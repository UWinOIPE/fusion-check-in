import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircleIcon, DownloadIcon } from '../../components/icons/NavIcons'
import { ProgramAutocomplete } from './ProgramAutocomplete'
import { QrPassPreview } from './QrPassPreview'
import { supabase } from '../../lib/supabaseClient'
import { fetchPassToken } from '../../data/passesData'
import { fetchFusionId } from '../../data/fusionIds'
import { generatePassPdf } from '../PassTools/generatePassPdf'
import type { Student } from '../StudentDirectory/studentDirectoryData'
import { handleEnterToAdvance } from '../../lib/formEnterNavigation'
import { radioGroupKeyDown } from '../../lib/radioGroup'
import {
  FACULTIES,
  LEVELS,
  YEARS,
  OTHER_OPTION,
  STUDENT_TYPES,
  STUDENT_ID_PATTERN,
  EMAIL_PATTERN,
  NAME_MAX_LENGTH,
  NAME_PATTERN,
  getLiveProgramSuggestions,
  suggestEmailCorrection,
  EMPTY_STUDENT_FORM,
  type NewStudentForm,
  type StudentLevel,
} from './addStudentData'

type FormErrors = Partial<Record<keyof NewStudentForm, string>>

const FIELD_LABEL_CLASSES = 'text-[13px] font-bold text-[#33415c]'
const FIELD_ERROR_CLASSES = 'text-[12.5px] font-semibold text-[#d1453d]'

// Visual asterisk on a required field's label. aria-hidden since the actual announcement to a
// screen reader comes from aria-required="true" on the input/select itself (added alongside every
// use of this), not from this mark — a screen reader reading a bare "*" out loud would be noise,
// not information.
function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-[#d1453d]">
      {' '}
      *
    </span>
  )
}
const CARD_CLASSES =
  'box-border flex w-full flex-col gap-[18px] rounded-2xl border border-[#eef6f5] bg-white px-[30px] py-7 shadow-[0_10px_30px_rgba(13,148,136,0.07)] max-[601px]:px-5 max-[601px]:py-[22px]'

function inputClasses(hasError: boolean) {
  return `w-full box-border rounded-[10px] px-3.5 py-3 bg-[#f7f9fc] text-sm text-[#12284a] border [transition:border-color_150ms_ease,background-color_150ms_ease,box-shadow_150ms_ease] focus:bg-white focus:border-[#0d9488] focus:shadow-[0_0_0_3px_rgba(13,148,136,0.12)] focus:outline-none ${
    hasError ? 'border-[#e05252]!' : 'border-[#e2e6ee]'
  }`
}

function getErrors(form: NewStudentForm): FormErrors {
  const errors: FormErrors = {}

  if (!form.firstName.trim()) {
    errors.firstName = 'This field is required'
  } else if (form.firstName.trim().length > NAME_MAX_LENGTH) {
    errors.firstName = `Must be ${NAME_MAX_LENGTH} characters or fewer`
  } else if (!NAME_PATTERN.test(form.firstName.trim())) {
    errors.firstName = 'Letters only, no numbers or symbols'
  }

  if (!form.lastName.trim()) {
    errors.lastName = 'This field is required'
  } else if (form.lastName.trim().length > NAME_MAX_LENGTH) {
    errors.lastName = `Must be ${NAME_MAX_LENGTH} characters or fewer`
  } else if (!NAME_PATTERN.test(form.lastName.trim())) {
    errors.lastName = 'Letters only, no numbers or symbols'
  }

  if (form.middleName.trim() && !NAME_PATTERN.test(form.middleName.trim())) {
    errors.middleName = 'Letters only, no numbers or symbols'
  }

  // Optional — matches the CSV import's "ID pending" allowance for a student collected before
  // their real number was known. Still validated when one is actually typed in.
  if (form.studentId.trim() && !STUDENT_ID_PATTERN.test(form.studentId.trim())) {
    errors.studentId = 'Student ID must be 9 digits'
  }

  const isOutsideStudent = form.studentType === 'Outside student'

  if (!form.email.trim()) {
    errors.email = 'This field is required'
  } else if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Enter a valid email address'
  } else if (!isOutsideStudent && !form.email.trim().toLowerCase().endsWith('@uwindsor.ca')) {
    // Only a University of Windsor student is held to the @uwindsor.ca domain — an outside
    // student's own school email, or a personal one, is exactly what we want to accept instead.
    errors.email = 'Must be a valid @uwindsor.ca email'
  }

  // Faculty, program and year are optional for now — only name and email are required to add a
  // student. Choosing "Other (type manually)" still requires actually typing a faculty name,
  // though, since leaving that blank would silently save nothing. An outside student's faculty
  // field is always free text (see the JSX below) and stays genuinely optional, same as it already
  // is for a University of Windsor student who leaves Faculty blank entirely.
  if (!isOutsideStudent && form.faculty === OTHER_OPTION && !form.customFaculty.trim()) {
    errors.customFaculty = 'This field is required'
  }

  return errors
}

interface SubmittedStudent {
  // A full profile, shaped exactly like Pass Tools' own Student — lets the success screen reuse
  // generatePassPdf() (and QrPassPreview) unchanged rather than a parallel one-off version of it.
  student: Student
  // The real random token the database generated for this student's pass, returned straight from
  // the insert below — the success screen's QR and PDF are built from this, never from the
  // student ID.
  passToken: string | null
}

export function AddStudentForm() {
  const [form, setForm] = useState<NewStudentForm>(EMPTY_STUDENT_FORM)
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [submitted, setSubmitted] = useState<SubmittedStudent | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const errors = attemptedSubmit ? getErrors(form) : {}
  const isOutsideStudent = form.studentType === 'Outside student'
  // An outside student's faculty is always the free-text field below (there's no dropdown to pick
  // from), same as choosing "Other" explicitly does for a University of Windsor student.
  const effectiveFaculty = isOutsideStudent || form.faculty === OTHER_OPTION ? form.customFaculty : form.faculty
  // Only relevant for an outside student — a University of Windsor email already has its exact
  // domain checked (errors.email above), so a second, softer suggestion for the same thing would
  // just be noise there.
  const emailSuggestion = isOutsideStudent && !errors.email ? suggestEmailCorrection(form.email) : null

  function updateField<K extends keyof NewStudentForm>(field: K, value: NewStudentForm[K]) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleStudentTypeChange(studentType: NewStudentForm['studentType']) {
    // Switching types clears the faculty/institution picks made under the other one, so a
    // leftover University of Windsor faculty selection (or a typed-in outside one) can't silently
    // carry over and get saved under the wrong type.
    setForm((prev) => ({ ...prev, studentType, faculty: '', customFaculty: '', institution: '', program: '' }))
  }

  function handleFacultyChange(faculty: string) {
    setForm((prev) => ({
      ...prev,
      faculty,
      customFaculty: faculty === OTHER_OPTION ? prev.customFaculty : '',
      program: '',
    }))
  }

  function handleLevelChange(level: StudentLevel) {
    setForm((prev) => ({ ...prev, level, program: '' }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setAttemptedSubmit(true)
    setSubmitError('')
    const currentErrors = getErrors(form)
    if (Object.keys(currentErrors).length > 0) return

    setSubmitting(true)
    const fullName = `${form.firstName} ${form.lastName}`.trim()

    const { data: student, error: studentError } = await supabase
      .from('students')
      .insert({
        // Blank -> no real number yet, not an empty string (which would collide with every other
        // pending student, violating the unique constraint) — same convention as CSV import.
        student_number: form.studentId.trim() || null,
        first_name: form.firstName.trim(),
        middle_name: form.middleName.trim() || null,
        last_name: form.lastName.trim(),
        email: form.email.trim(),
        faculty: effectiveFaculty,
        institution: isOutsideStudent ? form.institution.trim() || null : null,
        program: form.program,
        level: form.level,
        year: form.currentYear,
        status: 'Active',
        is_uwindsor_student: !isOutsideStudent,
      })
      .select()
      .single()

    if (studentError || !student) {
      setSubmitting(false)
      // Postgres reports exactly which column collided in `details` (e.g. "Key (email)=(...)
      // already exists.") — read that back to name the actual field instead of a vague catch-all,
      // falling back to the combined wording if the message shape ever changes.
      let duplicateMessage = 'A student with that ID or email already exists.'
      if (studentError?.code === '23505') {
        if (studentError.details?.includes('(email)')) {
          duplicateMessage = 'A student with that email already exists.'
        } else if (studentError.details?.includes('(student_number)')) {
          duplicateMessage = 'A student with that Student ID already exists.'
        }
      }
      setSubmitError(studentError?.code === '23505' ? duplicateMessage : 'Something went wrong creating this student. Please try again.')
      return
    }

    // There's no direct SELECT on `passes` anymore (schema-lock-pass-tokens.sql), so the insert
    // can't read its own row back via `.select()` the way it used to — RLS blocks that RETURNING
    // just like any other select. Insert, then fetch the token through get_pass_token(), the same
    // Admin-only path Pass Tools already uses.
    const { error: passError } = await supabase.from('passes').insert({ student_id: student.id })
    const passToken = passError ? null : await fetchPassToken(student.id)
    setSubmitting(false)

    if (passError) {
      setSubmitError('Student was created, but their pass could not be generated. Please try reissuing it from Pass Tools.')
    }

    setSubmitted({
      student: {
        id: student.student_number,
        uuid: student.id,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        fullName,
        email: form.email.trim(),
        faculty: effectiveFaculty,
        program: form.program,
        level: form.level,
        year: form.currentYear,
        status: 'Active',
        dateJoined: student.created_at,
        passStatus: 'Active',
        reissueCount: 0,
        isUwindsorStudent: !isOutsideStudent,
        institution: isOutsideStudent ? form.institution.trim() || null : null,
      },
      passToken,
    })
  }

  function handleAddAnother() {
    setForm(EMPTY_STUDENT_FORM)
    setAttemptedSubmit(false)
    setSubmitted(null)
    setSubmitError('')
  }

  const [downloading, setDownloading] = useState(false)

  async function handleDownloadPass() {
    if (!submitted?.passToken) return
    setDownloading(true)
    try {
      const fusionId = await fetchFusionId(submitted.student.uuid).catch(() => null)
      await generatePassPdf(submitted.student, submitted.passToken, fusionId)
    } finally {
      setDownloading(false)
    }
  }

  const [programSuggestions, setProgramSuggestions] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false
    getLiveProgramSuggestions(effectiveFaculty, form.level).then((suggestions) => {
      if (cancelled) return
      setProgramSuggestions(suggestions)
    })
    return () => {
      cancelled = true
    }
  }, [effectiveFaculty, form.level])

  if (submitted) {
    return (
      <div className="flex w-full flex-col items-center gap-3.5 rounded-[20px] border border-[#eef6f5] bg-white px-9 py-12 text-center shadow-[0_10px_30px_rgba(13,148,136,0.08)] max-[601px]:px-[22px] max-[601px]:py-9">
        <div className="mb-1 flex h-16 w-16 items-center justify-center rounded-full bg-[#ccfbf1] text-[#0d9488] [animation:add-student-check-pop_420ms_cubic-bezier(0.34,1.56,0.64,1)]">
          <CheckCircleIcon size={30} />
        </div>
        <h1 className="m-0 text-2xl font-extrabold text-[#1d1d1f]">You&apos;re all set!</h1>
        <p className="m-0 mb-2 text-[15px] text-[#6b7a94]">
          {submitted.student.fullName}&apos;s permanent Fusion Pass has been generated.
        </p>

        <QrPassPreview
          passToken={submitted.passToken}
          name={submitted.student.fullName}
          faculty={submitted.student.faculty}
          level={submitted.student.level}
          year={submitted.student.year}
        />

        <div className="mt-4 flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={handleDownloadPass}
            disabled={downloading || !submitted.passToken}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-none bg-[#0d9488] px-5 py-[13px] text-sm font-bold text-white cursor-pointer [transition:background-color_150ms_ease,translate_150ms_ease] hover:not-disabled:-translate-y-px hover:not-disabled:bg-[#0b7d73] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <DownloadIcon size={16} />
            {downloading ? 'Generating PDF…' : 'Download Pass'}
          </button>

          <div className="flex w-full gap-3 max-[601px]:flex-col">
            <button
              type="button"
              className="flex-1 rounded-xl border border-[#d8e2e0] bg-transparent px-5 py-[13px] text-sm font-bold text-[#56617a] cursor-pointer [transition:background-color_150ms_ease,border-color_150ms_ease] hover:border-[#c3d1cf] hover:bg-[#f7f9fc]"
              onClick={handleAddAnother}
            >
              Add another student
            </button>
            <button
              type="button"
              className="flex-1 rounded-xl border border-[#d8e2e0] bg-transparent px-5 py-[13px] text-sm font-bold text-[#56617a] cursor-pointer [transition:background-color_150ms_ease,border-color_150ms_ease] hover:border-[#c3d1cf] hover:bg-[#f7f9fc]"
              onClick={() => window.close()}
            >
              Close this tab
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form className="flex w-full flex-col gap-[22px]" onSubmit={handleSubmit} onKeyDown={handleEnterToAdvance} noValidate>
      <section className={CARD_CLASSES}>
        <h2 className="m-0 mb-0.5 text-[13px] font-extrabold tracking-[0.6px] text-[#0d9488] uppercase">Personal Info</h2>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Student type</span>
          <div
            role="radiogroup"
            aria-label="Student type"
            className="inline-flex w-fit gap-0.5 rounded-xl bg-[#eef1f6] p-1"
          >
            {STUDENT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={form.studentType === type}
                tabIndex={form.studentType === type ? 0 : -1}
                onClick={() => handleStudentTypeChange(type)}
                onKeyDown={(e) => radioGroupKeyDown(e, (i) => handleStudentTypeChange(STUDENT_TYPES[i]))}
                className={`rounded-[9px] border-none px-5 py-[9px] text-[13.5px] font-semibold [transition:background-color_150ms_ease,color_150ms_ease] ${
                  form.studentType === type ? 'bg-[#12284a] text-white' : 'cursor-pointer bg-transparent text-[#56617a] hover:text-[#12284a]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="firstName" className={FIELD_LABEL_CLASSES}>
            First Name
            <RequiredMark />
          </label>
          <input
            id="firstName"
            type="text"
            value={form.firstName}
            onChange={(e) => updateField('firstName', e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            className={inputClasses(Boolean(errors.firstName))}
            aria-required="true"
            aria-invalid={Boolean(errors.firstName)}
            aria-describedby={errors.firstName ? 'firstName-error' : undefined}
          />
          {errors.firstName && (
            <span id="firstName-error" role="alert" className={FIELD_ERROR_CLASSES}>
              {errors.firstName}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="middleName" className={FIELD_LABEL_CLASSES}>
            Middle Name
          </label>
          <input
            id="middleName"
            type="text"
            value={form.middleName}
            onChange={(e) => updateField('middleName', e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            className={inputClasses(Boolean(errors.middleName))}
            aria-invalid={Boolean(errors.middleName)}
            aria-describedby={errors.middleName ? 'middleName-error' : undefined}
          />
          {errors.middleName && (
            <span id="middleName-error" role="alert" className={FIELD_ERROR_CLASSES}>
              {errors.middleName}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="lastName" className={FIELD_LABEL_CLASSES}>
            Last Name
            <RequiredMark />
          </label>
          <input
            id="lastName"
            type="text"
            value={form.lastName}
            onChange={(e) => updateField('lastName', e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            className={inputClasses(Boolean(errors.lastName))}
            aria-required="true"
            aria-invalid={Boolean(errors.lastName)}
            aria-describedby={errors.lastName ? 'lastName-error' : undefined}
          />
          {errors.lastName && (
            <span id="lastName-error" role="alert" className={FIELD_ERROR_CLASSES}>
              {errors.lastName}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-[18px] max-[601px]:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="studentId" className={FIELD_LABEL_CLASSES}>
              Student ID
            </label>
            <input
              id="studentId"
              type="text"
              inputMode="numeric"
              value={form.studentId}
              onChange={(e) => updateField('studentId', e.target.value)}
              className={inputClasses(Boolean(errors.studentId))}
              placeholder="Leave blank if not known yet"
              aria-invalid={Boolean(errors.studentId)}
              aria-describedby={errors.studentId ? 'studentId-error' : undefined}
            />
            {errors.studentId && (
              <span id="studentId-error" role="alert" className={FIELD_ERROR_CLASSES}>
                {errors.studentId}
              </span>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="email" className={FIELD_LABEL_CLASSES}>
              {isOutsideStudent ? 'Email' : 'University Email'}
              <RequiredMark />
            </label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              className={inputClasses(Boolean(errors.email))}
              placeholder={isOutsideStudent ? 'e.g. their school or personal email' : 'e.g. student@uwindsor.ca'}
              aria-required="true"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <span id="email-error" role="alert" className={FIELD_ERROR_CLASSES}>
                {errors.email}
              </span>
            )}
            {emailSuggestion && (
              <p className="m-0 text-[12.5px] font-semibold text-[#9a6b0d]">
                Did you mean{' '}
                <button
                  type="button"
                  onClick={() => updateField('email', emailSuggestion)}
                  className="cursor-pointer border-none bg-transparent p-0 font-bold text-[#0d9488] underline"
                >
                  {emailSuggestion}
                </button>
                ?
              </p>
            )}
          </div>
        </div>
      </section>

      <section className={CARD_CLASSES}>
        <h2 className="m-0 mb-0.5 text-[13px] font-extrabold tracking-[0.6px] text-[#0d9488] uppercase">Academic Info</h2>

        {isOutsideStudent ? (
          // Institution (which school or company) and Faculty (which department within it) are
          // genuinely two different things — kept as two separate, plain typed-in fields, both
          // optional, rather than one combined field someone has to awkwardly fit both into.
          <>
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="institution" className={FIELD_LABEL_CLASSES}>
                Institution
              </label>
              <input
                id="institution"
                type="text"
                value={form.institution}
                onChange={(e) => updateField('institution', e.target.value)}
                className={inputClasses(false)}
                placeholder="e.g. their school or company"
              />
            </div>

            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="customFaculty" className={FIELD_LABEL_CLASSES}>
                Faculty
              </label>
              <input
                id="customFaculty"
                type="text"
                value={form.customFaculty}
                onChange={(e) => updateField('customFaculty', e.target.value)}
                className={inputClasses(false)}
                placeholder="e.g. their department, if they have one"
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="faculty" className={FIELD_LABEL_CLASSES}>
                Faculty
              </label>
              <select
                id="faculty"
                value={form.faculty}
                onChange={(e) => handleFacultyChange(e.target.value)}
                className={`${inputClasses(Boolean(errors.faculty))} cursor-pointer`}
                aria-invalid={Boolean(errors.faculty)}
                aria-describedby={errors.faculty ? 'faculty-error' : undefined}
              >
                <option value="">Select a faculty</option>
                {FACULTIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
                <option value={OTHER_OPTION}>{OTHER_OPTION}</option>
              </select>
              {errors.faculty && (
                <span id="faculty-error" role="alert" className={FIELD_ERROR_CLASSES}>
                  {errors.faculty}
                </span>
              )}
            </div>

            {form.faculty === OTHER_OPTION && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="customFaculty" className={FIELD_LABEL_CLASSES}>
                  Faculty name
                </label>
                <input
                  id="customFaculty"
                  type="text"
                  value={form.customFaculty}
                  onChange={(e) => updateField('customFaculty', e.target.value)}
                  className={inputClasses(Boolean(errors.customFaculty))}
                  placeholder="Enter the faculty name"
                  autoFocus
                  aria-invalid={Boolean(errors.customFaculty)}
                  aria-describedby={errors.customFaculty ? 'customFaculty-error' : undefined}
                />
                {errors.customFaculty && (
                  <span id="customFaculty-error" role="alert" className={FIELD_ERROR_CLASSES}>
                    {errors.customFaculty}
                  </span>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="level" className={FIELD_LABEL_CLASSES}>
            Program Level
          </label>
          <select
            id="level"
            value={form.level}
            onChange={(e) => handleLevelChange(e.target.value as StudentLevel)}
            className={`${inputClasses(false)} cursor-pointer`}
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="program" className={FIELD_LABEL_CLASSES}>
            Course / Academic Program
          </label>
          <ProgramAutocomplete
            id="program"
            value={form.program}
            onChange={(value) => updateField('program', value)}
            suggestions={programSuggestions}
            disabled={!effectiveFaculty}
            hasError={Boolean(errors.program)}
          />
          {errors.program && (
            <span id="program-error" role="alert" className={FIELD_ERROR_CLASSES}>
              {errors.program}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="currentYear" className={FIELD_LABEL_CLASSES}>
            Current Year
          </label>
          <select
            id="currentYear"
            value={form.currentYear}
            onChange={(e) => updateField('currentYear', e.target.value)}
            className={`${inputClasses(Boolean(errors.currentYear))} cursor-pointer`}
            aria-invalid={Boolean(errors.currentYear)}
            aria-describedby={errors.currentYear ? 'currentYear-error' : undefined}
          >
            <option value="">Select a year</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {errors.currentYear && (
            <span id="currentYear-error" role="alert" className={FIELD_ERROR_CLASSES}>
              {errors.currentYear}
            </span>
          )}
        </div>
      </section>

      {submitError && (
        <div className="rounded-[10px] border border-[#f8c9c9] bg-[#fde8e8] px-3.5 py-3 text-[13px] font-semibold text-[#d1453d]">
          {submitError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-[14px] border-none bg-[linear-gradient(120deg,#0d9488,#14b8a6)] px-6 py-4 text-[15.5px] font-extrabold text-white cursor-pointer shadow-[0_10px_24px_rgba(13,148,136,0.25)] [transition:translate_150ms_ease,box-shadow_150ms_ease] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(13,148,136,0.32)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Adding student…' : 'Add student'}
      </button>
    </form>
  )
}
