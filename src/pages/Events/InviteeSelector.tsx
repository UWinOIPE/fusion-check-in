import { useMemo, useRef, useState } from 'react'
import {
  parseTabularFile,
  isSupportedTabularFile,
  TABULAR_FILE_ACCEPT,
  UNSUPPORTED_FILE_MESSAGE,
} from '../../lib/parseTabularFile'
import { SearchIcon, FileUploadIcon, PersonPlusIcon, XIcon } from '../../components/icons/NavIcons'
import { openInNewTabWithSession } from '../../lib/newTabSession'
import { Pill } from '../../components/Pill/Pill'
import { radioGroupKeyDown } from '../../lib/radioGroup'
import { FACULTIES, YEARS, STUDENT_TYPES, EMAIL_PATTERN, NAME_PATTERN, type StudentType } from '../AddStudent/addStudentData'
import { STATUS_COLORS, quickAddStudent, type Student } from '../StudentDirectory/studentDirectoryData'

interface InviteeSelectorProps {
  students: Student[]
  loading: boolean
  selected: Set<string> // student uuids
  onChange: (next: Set<string>) => void
  // Completed events keep their invite list as a historical record — the list still renders (so
  // staff can see who was invited) but nothing here can change it.
  readOnly?: boolean
  // Called once a quick-added student is actually saved, so the parent can add them to its own
  // student list — otherwise they'd vanish from view the moment this component re-filters, since
  // `students` itself is owned by the parent, not this component.
  onStudentAdded: (student: Student) => void
}

interface QuickAddForm {
  firstName: string
  lastName: string
  email: string
  studentType: StudentType
  institution: string
}

const EMPTY_QUICK_ADD_FORM: QuickAddForm = {
  firstName: '',
  lastName: '',
  email: '',
  studentType: 'University of Windsor',
  institution: '',
}

const FILTER_SELECT_CLASSES =
  'w-full rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-[9px] text-[13px] font-semibold text-[#12284a] cursor-pointer [transition:border-color_150ms_ease] hover:border-[#c7d0e0] focus:border-[#0d9488] focus:outline-none'
const SMALL_BTN_CLASSES =
  'inline-flex items-center gap-1.5 rounded-[10px] border border-[#dbf3ef] bg-[#f0fdfa] px-3.5 py-2 text-[12.5px] font-bold text-[#0d9488] cursor-pointer [transition:background-color_150ms_ease] hover:bg-[#dbf3ef] disabled:cursor-not-allowed disabled:opacity-50'
const TH_CLASSES =
  'border-b border-[#eef1f6] px-3.5 py-3 text-left text-[11px] font-bold tracking-[0.4px] whitespace-nowrap text-[#9aa6ba] uppercase'

// Matches the CSV header normalising in csvImportData.ts — one column is enough here.
function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

const STUDENT_NUMBER_ALIASES = ['student_number', 'student_id', 'studentid', 'id_number', 'id']
const EMAIL_ALIASES = ['email', 'email_address', 'university_email']

interface CsvPreview {
  matched: { value: string; student: Student }[]
  unmatched: string[]
  columnUsed: 'student_number' | 'email'
}

export function InviteeSelector({ students, loading, selected, onChange, readOnly = false, onStudentAdded }: InviteeSelectorProps) {
  const [search, setSearch] = useState('')
  const [faculty, setFaculty] = useState('All')
  const [program, setProgram] = useState('All')
  const [year, setYear] = useState('All')
  const [csvOpen, setCsvOpen] = useState(false)
  const [csvError, setCsvError] = useState('')
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null)
  const csvInputRef = useRef<HTMLInputElement>(null)

  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [quickAddForm, setQuickAddForm] = useState<QuickAddForm>(EMPTY_QUICK_ADD_FORM)
  const [quickAddError, setQuickAddError] = useState('')
  const [quickAddSubmitting, setQuickAddSubmitting] = useState(false)

  function updateQuickAdd<K extends keyof QuickAddForm>(key: K, value: QuickAddForm[K]) {
    setQuickAddForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleQuickAddSubmit() {
    setQuickAddError('')
    const firstName = quickAddForm.firstName.trim()
    const lastName = quickAddForm.lastName.trim()
    const email = quickAddForm.email.trim()
    const isOutsideStudent = quickAddForm.studentType === 'Outside student'

    if (!firstName || !NAME_PATTERN.test(firstName)) {
      setQuickAddError('Enter a valid first name.')
      return
    }
    if (!lastName || !NAME_PATTERN.test(lastName)) {
      setQuickAddError('Enter a valid last name.')
      return
    }
    if (!email || !EMAIL_PATTERN.test(email)) {
      setQuickAddError('Enter a valid email address.')
      return
    }
    if (!isOutsideStudent && !email.toLowerCase().endsWith('@uwindsor.ca')) {
      setQuickAddError('Must be a valid @uwindsor.ca email, or switch to Outside student.')
      return
    }

    setQuickAddSubmitting(true)
    try {
      const student = await quickAddStudent({
        firstName,
        lastName,
        email,
        isUwindsorStudent: !isOutsideStudent,
        institution: isOutsideStudent ? quickAddForm.institution.trim() || null : null,
      })
      onStudentAdded(student)
      const next = new Set(selected)
      next.add(student.uuid)
      onChange(next)
      setQuickAddForm(EMPTY_QUICK_ADD_FORM)
      setQuickAddOpen(false)
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code
      const details = (err as { details?: string })?.details
      if (code === '23505' && details?.includes('(email)')) {
        setQuickAddError('A student with that email already exists.')
      } else {
        setQuickAddError('Something went wrong adding this student. Please try again.')
      }
    } finally {
      setQuickAddSubmitting(false)
    }
  }

  const programs = useMemo(() => Array.from(new Set(students.map((s) => s.program).filter(Boolean))).sort(), [students])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((s) => {
      if (faculty !== 'All' && s.faculty !== faculty) return false
      if (program !== 'All' && s.program !== program) return false
      if (year !== 'All' && s.year !== year) return false
      if (query) {
        const haystack = `${s.fullName} ${s.email} ${s.id}`.toLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    })
  }, [students, search, faculty, program, year])

  const filteredAllSelected = filtered.length > 0 && filtered.every((s) => selected.has(s.uuid))

  function toggle(uuid: string) {
    if (readOnly) return
    const next = new Set(selected)
    if (next.has(uuid)) next.delete(uuid)
    else next.add(uuid)
    onChange(next)
  }

  function selectAllFiltered() {
    const next = new Set(selected)
    for (const s of filtered) next.add(s.uuid)
    onChange(next)
  }

  function clearFiltered() {
    const next = new Set(selected)
    for (const s of filtered) next.delete(s.uuid)
    onChange(next)
  }

  function handleReset() {
    setSearch('')
    setFaculty('All')
    setProgram('All')
    setYear('All')
  }

  function handleCsvFile(file: File) {
    setCsvError('')
    setCsvPreview(null)
    if (!isSupportedTabularFile(file)) {
      setCsvError(UNSUPPORTED_FILE_MESSAGE)
      return
    }

    parseTabularFile(file, {
      complete: (results) => {
        const headers = results.meta.fields
        const byNormalized = new Map<string, string>()
        for (const h of headers) {
          const norm = normalizeHeader(h)
          if (!byNormalized.has(norm)) byNormalized.set(norm, h)
        }

        const numberHeader = STUDENT_NUMBER_ALIASES.map((a) => byNormalized.get(a)).find(Boolean)
        const emailHeader = EMAIL_ALIASES.map((a) => byNormalized.get(a)).find(Boolean)
        if (!numberHeader && !emailHeader) {
          setCsvError('This CSV needs a student_number column (or an email column as a fallback).')
          return
        }
        // Shown in the preview below as the primary method — the per-row loop still falls back to
        // email for any individual row whose student number is blank (a student added before
        // their real number was known), rather than requiring one column for the whole file.
        const columnUsed: CsvPreview['columnUsed'] = numberHeader ? 'student_number' : 'email'

        // Students whose real number isn't known yet can't be matched by one — only by email.
        const byNumber = new Map(students.filter((s) => s.id).map((s) => [(s.id as string).trim().toLowerCase(), s]))
        const byEmail = new Map(students.map((s) => [s.email.trim().toLowerCase(), s]))

        const matched: CsvPreview['matched'] = []
        const unmatched: string[] = []
        const seen = new Set<string>()

        for (const row of results.data) {
          const numberValue = numberHeader ? (row[numberHeader] ?? '').trim() : ''
          const emailValue = emailHeader ? (row[emailHeader] ?? '').trim() : ''
          // Prefer the student number per row, but a row with a blank one still gets a shot via
          // email instead of being silently skipped — the CSV having the column at all shouldn't
          // mean every blank cell in it goes unmatched when that row's email could identify them.
          const usingNumber = numberValue !== ''
          const value = usingNumber ? numberValue : emailValue
          if (!value) continue
          const key = value.toLowerCase()
          if (seen.has(key)) continue
          seen.add(key)

          const student = usingNumber ? byNumber.get(key) : byEmail.get(key)
          if (student) matched.push({ value, student })
          else unmatched.push(value)
        }

        if (matched.length === 0 && unmatched.length === 0) {
          setCsvError('This CSV has no rows to read.')
          return
        }
        setCsvPreview({ matched, unmatched, columnUsed })
      },
      error: () => setCsvError('Could not read this file. Please check it is a valid CSV or Excel (.xlsx) file and try again.'),
    })
  }

  function confirmCsv() {
    if (!csvPreview) return
    const next = new Set(selected)
    for (const m of csvPreview.matched) next.add(m.student.uuid)
    onChange(next)
    setCsvPreview(null)
    setCsvOpen(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-[13.5px] font-bold text-[#12284a]">
          {selected.size} student{selected.size === 1 ? '' : 's'} invited
        </span>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuickAddOpen((open) => !open)
                setCsvOpen(false)
              }}
              className={SMALL_BTN_CLASSES}
            >
              <PersonPlusIcon size={14} />
              {quickAddOpen ? 'Hide add student' : 'Add new student'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCsvOpen((open) => !open)
                setQuickAddOpen(false)
              }}
              className={SMALL_BTN_CLASSES}
            >
              <FileUploadIcon size={14} />
              {csvOpen ? 'Hide CSV upload' : 'Upload CSV'}
            </button>
          </div>
        )}
      </div>

      {readOnly && (
        <p className="m-0 rounded-[10px] border border-[#eef1f6] bg-[#fbfcfe] px-3.5 py-2.5 text-[12.5px] text-[#7c8aa0]">
          Invited students can&rsquo;t be changed after this event has ended.
        </p>
      )}

      {!readOnly && quickAddOpen && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-[#eef1f6] bg-[#fbfcfe] p-4">
          <p className="m-0 text-[12.5px] text-[#7c8aa0]">Not in the directory yet? Add them here, and they&rsquo;ll be invited right away.</p>

          <div role="radiogroup" aria-label="Student type" className="inline-flex w-fit gap-0.5 rounded-xl bg-[#eef1f6] p-1">
            {STUDENT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={quickAddForm.studentType === type}
                tabIndex={quickAddForm.studentType === type ? 0 : -1}
                onClick={() => updateQuickAdd('studentType', type)}
                onKeyDown={(e) => radioGroupKeyDown(e, (i) => updateQuickAdd('studentType', STUDENT_TYPES[i]))}
                className={`rounded-[9px] border-none px-4 py-2 text-[12.5px] font-semibold cursor-pointer [transition:background-color_150ms_ease,color_150ms_ease] ${
                  quickAddForm.studentType === type ? 'bg-[#12284a] text-white' : 'bg-transparent text-[#56617a] hover:text-[#12284a]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 max-[480px]:grid-cols-1">
            <input
              type="text"
              aria-label="First name"
              value={quickAddForm.firstName}
              onChange={(e) => updateQuickAdd('firstName', e.target.value)}
              placeholder="First name"
              className="w-full rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-2.5 text-[13px] text-[#12284a] outline-none focus:border-[#0d9488]"
            />
            <input
              type="text"
              aria-label="Last name"
              value={quickAddForm.lastName}
              onChange={(e) => updateQuickAdd('lastName', e.target.value)}
              placeholder="Last name"
              className="w-full rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-2.5 text-[13px] text-[#12284a] outline-none focus:border-[#0d9488]"
            />
          </div>

          <input
            type="email"
            aria-label="Email"
            value={quickAddForm.email}
            onChange={(e) => updateQuickAdd('email', e.target.value)}
            placeholder={quickAddForm.studentType === 'Outside student' ? 'Their email' : 'e.g. student@uwindsor.ca'}
            className="w-full rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-2.5 text-[13px] text-[#12284a] outline-none focus:border-[#0d9488]"
          />

          {quickAddForm.studentType === 'Outside student' && (
            <input
              type="text"
              aria-label="Institution"
              value={quickAddForm.institution}
              onChange={(e) => updateQuickAdd('institution', e.target.value)}
              placeholder="Their school or institution (optional)"
              className="w-full rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-2.5 text-[13px] text-[#12284a] outline-none focus:border-[#0d9488]"
            />
          )}

          {quickAddError && (
            <div className="rounded-[10px] border border-[#f8c9c9] bg-[#fde8e8] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#d1453d]">
              {quickAddError}
            </div>
          )}

          <button
            type="button"
            onClick={handleQuickAddSubmit}
            disabled={quickAddSubmitting}
            className="inline-flex w-fit items-center gap-1.5 rounded-[10px] border-none bg-[#0d9488] px-4 py-2 text-[12.5px] font-bold text-white cursor-pointer [transition:background-color_150ms_ease] hover:bg-[#0b7d73] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {quickAddSubmitting ? 'Adding...' : 'Add & invite'}
          </button>
        </div>
      )}

      {!readOnly && csvOpen && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-[#eef1f6] bg-[#fbfcfe] p-4">
          <p className="m-0 text-[12.5px] text-[#7c8aa0]">
            Upload a CSV or Excel file with a <span className="font-semibold text-[#12284a]">student_number</span> column, an{' '}
            <span className="font-semibold text-[#12284a]">email</span> column, or both. Nothing is added until you confirm.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => csvInputRef.current?.click()} className={SMALL_BTN_CLASSES}>
              Choose file
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept={TABULAR_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleCsvFile(file)
                e.target.value = ''
              }}
            />
          </div>

          {csvError && (
            <div className="rounded-[10px] border border-[#f8c9c9] bg-[#fde8e8] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#d1453d]">
              {csvError}
            </div>
          )}

          {csvPreview && (
            <div className="flex flex-col gap-2.5">
              <p className="m-0 text-[12.5px] font-bold text-[#12284a]">
                Matched by {csvPreview.columnUsed === 'student_number' ? 'student number' : 'email'}:{' '}
                {csvPreview.matched.length} matched, {csvPreview.unmatched.length} not found
              </p>

              {csvPreview.matched.length > 0 && (
                <div className="max-h-[150px] overflow-y-auto rounded-[10px] border border-[#d3f1e2] bg-[#f3fbf7] px-3 py-2.5 text-[12.5px] text-[#12284a]">
                  {csvPreview.matched.map((m) => (
                    <div key={m.student.uuid}>
                      <span className="font-semibold">{m.value}</span> &rarr; {m.student.fullName} ({m.student.email})
                    </div>
                  ))}
                </div>
              )}

              {csvPreview.unmatched.length > 0 && (
                <div className="max-h-[150px] overflow-y-auto rounded-[10px] border border-[#f8c9c9] bg-[#fdf3f3] px-3 py-2.5 text-[12.5px] text-[#d1453d]">
                  <p className="m-0 mb-1 font-bold">No student found for:</p>
                  {csvPreview.unmatched.map((value) => (
                    <div key={value}>{value}</div>
                  ))}
                </div>
              )}

              {csvPreview.matched.length === 0 && csvPreview.unmatched.length > 0 && (
                <div className="flex flex-col gap-2 rounded-[10px] border border-[#fde3c4] bg-[#fffaf3] px-3.5 py-3 text-[12.5px] text-[#a0740f]">
                  <p className="m-0">None of these are in the Student Directory yet. Add them as students first, then come back and invite them.</p>
                  <a
                    href="/students/import"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => openInNewTabWithSession(e, '/students/import')}
                    className="inline-flex w-fit items-center gap-1.5 rounded-[9px] border-none bg-[#0d9488] px-3.5 py-2 text-[12.5px] font-bold text-white no-underline cursor-pointer hover:bg-[#0b7d73]"
                  >
                    <PersonPlusIcon size={14} />
                    Add students
                  </a>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={confirmCsv}
                  disabled={csvPreview.matched.length === 0}
                  className="rounded-[10px] border-none bg-[#0d9488] px-4 py-2 text-[12.5px] font-bold text-white cursor-pointer [transition:background-color_150ms_ease] hover:bg-[#0b7d73] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add {csvPreview.matched.length} matched
                </button>
                <button
                  type="button"
                  onClick={() => setCsvPreview(null)}
                  className="rounded-[10px] border border-[#e2e6ee] bg-white px-4 py-2 text-[12.5px] font-bold text-[#56617a] cursor-pointer hover:bg-[#f2f5fa]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        <div className="flex items-center gap-2 rounded-[10px] border border-[#e2e6ee] bg-white px-3 py-[9px] text-[#7c8aa0] [transition:border-color_150ms_ease] focus-within:border-[#0d9488]">
          <SearchIcon size={15} />
          <input
            type="text"
            aria-label="Search invitees by name, email, or student ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, ID..."
            className="w-full min-w-0 border-none text-[13px] text-[#12284a] outline-none"
          />
        </div>

        <select className={FILTER_SELECT_CLASSES} value={faculty} onChange={(e) => setFaculty(e.target.value)}>
          <option value="All">All faculties</option>
          {FACULTIES.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <select className={FILTER_SELECT_CLASSES} value={program} onChange={(e) => setProgram(e.target.value)}>
          <option value="All">All programs</option>
          {programs.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select className={FILTER_SELECT_CLASSES} value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="All">All years</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {!readOnly && (
          <>
            <button type="button" onClick={selectAllFiltered} disabled={filtered.length === 0 || filteredAllSelected} className={SMALL_BTN_CLASSES}>
              Select all {filtered.length} filtered
            </button>
            <button
              type="button"
              onClick={clearFiltered}
              disabled={filtered.length === 0 || !filtered.some((s) => selected.has(s.uuid))}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#e2e6ee] bg-white px-3.5 py-2 text-[12.5px] font-bold text-[#56617a] cursor-pointer [transition:background-color_150ms_ease] hover:bg-[#f2f5fa] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear filtered
            </button>
          </>
        )}
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-[10px] border-none bg-transparent px-2 py-2 text-[12.5px] font-bold text-[#9aa6ba] cursor-pointer hover:text-[#56617a]"
        >
          <XIcon size={12} />
          Reset filters
        </button>
      </div>

      {loading ? (
        <p className="m-0 py-6 text-center text-[13px] text-[#7c8aa0]">Loading students&hellip;</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <p className="m-0 text-[13px] text-[#7c8aa0]">No students match these filters.</p>
          {!readOnly && !quickAddOpen && (
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#dbf3ef] bg-[#f0fdfa] px-3.5 py-2 text-[12.5px] font-bold text-[#0d9488] cursor-pointer hover:bg-[#dbf3ef]"
            >
              <PersonPlusIcon size={14} />
              Not in the directory? Add them
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="max-h-[380px] overflow-auto rounded-[14px] border border-[#eef1f6] max-[701px]:hidden">
            <table className="w-full min-w-[820px] border-collapse">
              <thead className="sticky top-0 bg-white">
                <tr>
                  <th className={`${TH_CLASSES} w-10`} />
                  <th className={TH_CLASSES}>Student</th>
                  <th className={TH_CLASSES}>Email</th>
                  <th className={TH_CLASSES}>Faculty</th>
                  <th className={TH_CLASSES}>Program</th>
                  <th className={TH_CLASSES}>Level &amp; Year</th>
                  <th className={TH_CLASSES}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((student) => {
                  const isSelected = selected.has(student.uuid)
                  const statusColor = STATUS_COLORS[student.status]
                  return (
                    <tr
                      key={student.uuid}
                      onClick={readOnly ? undefined : () => toggle(student.uuid)}
                      className={`[transition:background-color_150ms_ease] ${readOnly ? '' : 'cursor-pointer'} ${isSelected ? 'bg-[#f0fdfa]' : readOnly ? '' : 'hover:bg-[#f7f9fc]'}`}
                    >
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={readOnly}
                          onChange={() => toggle(student.uuid)}
                          onClick={(e) => e.stopPropagation()}
                          className="h-4 w-4 cursor-pointer accent-[#0d9488] disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle text-[13px] whitespace-nowrap">
                        <div className="font-bold text-[#12284a]">{student.fullName}</div>
                        <div className="text-[11.5px] text-[#9aa6ba]">{student.id ?? 'ID pending'}</div>
                      </td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle text-[12.5px] text-[#33415c]">{student.email}</td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle text-[12.5px] text-[#33415c]">{student.faculty}</td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle text-[12.5px] text-[#33415c]">{student.program}</td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle text-[12.5px] whitespace-nowrap text-[#33415c]">
                        <div className="font-semibold text-[#12284a]">{student.level}</div>
                        <div className="text-[11.5px] text-[#9aa6ba]">{student.year}</div>
                      </td>
                      <td className="border-b border-[#f2f4f8] px-3.5 py-3 align-middle">
                        <Pill bg={statusColor.bg} text={statusColor.text}>
                          {student.status}
                        </Pill>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="hidden max-h-[380px] flex-col gap-2 overflow-y-auto max-[701px]:flex">
            {filtered.map((student) => {
              const isSelected = selected.has(student.uuid)
              const statusColor = STATUS_COLORS[student.status]
              return (
                <div
                  key={student.uuid}
                  onClick={readOnly ? undefined : () => toggle(student.uuid)}
                  className={`flex gap-3 rounded-[14px] border p-3.5 ${readOnly ? '' : 'cursor-pointer'} ${
                    isSelected ? 'border-[#ccfbf1] bg-[#f0fdfa]' : 'border-[#eef1f6] bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={readOnly}
                    onChange={() => toggle(student.uuid)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#0d9488] disabled:cursor-not-allowed"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-bold text-[#12284a]">{student.fullName}</span>
                      <Pill bg={statusColor.bg} text={statusColor.text}>
                        {student.status}
                      </Pill>
                    </div>
                    <span className="text-[12px] text-[#56617a]">{student.id ?? 'ID pending'} &middot; {student.email}</span>
                    {student.faculty && <span className="text-[12px] text-[#56617a]">{student.faculty}</span>}
                    <span className="text-[12px] text-[#56617a]">
                      {[student.program, student.level, student.year].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
