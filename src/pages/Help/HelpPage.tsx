import type { ReactNode } from 'react'

// A short reference guide for staff using Fusion Check-In day to day. Content lives in one file as
// a single scrollable page, edited the same way as everything else here: a normal code change,
// reviewed and deployed like any other page.

interface GuideTopic {
  id: string
  title: string
}

const TOPICS: GuideTopic[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'adding-a-student', title: 'Adding a student' },
  { id: 'importing-students', title: 'Importing students from a file' },
  { id: 'student-directory', title: 'Student directory and filters' },
  { id: 'creating-an-event', title: 'Creating an event' },
  { id: 'inviting-students', title: 'Inviting students to an event' },
  { id: 'checking-in', title: 'Checking students in' },
  { id: 'fusion-passes', title: 'Fusion Passes (QR codes)' },
  { id: 'monitoring-analytics', title: 'Live monitoring and reports' },
  { id: 'staff-accounts', title: 'Staff accounts and roles' },
  { id: 'troubleshooting', title: 'Troubleshooting and FAQ' },
]

function Tip({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3 rounded-[10px] border border-[#bfe8e0] bg-[#eefaf8] px-3.5 py-2.5 text-[13px] leading-[1.55] text-[#0b7266]">
      <span className="font-bold">Tip. </span>
      {children}
    </div>
  )
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5 text-[14px] leading-[1.6] text-[#33415c]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-[#eef2fb] text-[11.5px] font-bold text-[#3c5aa6]">
            {index + 1}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  )
}

interface GuideSectionProps {
  id: string
  title: string
  children: ReactNode
}

function GuideSection({ id, title, children }: GuideSectionProps) {
  return (
    <section id={id} className="scroll-mt-[90px] border-t border-[#eef1f6] px-6 py-7 first:border-t-0 first:pt-6 max-[641px]:px-5">
      <h2 className="m-0 mb-2.5 text-[18px] font-extrabold tracking-[-0.01em] text-[#1d1d1f]">{title}</h2>
      {children}
    </section>
  )
}

// A simple numbered flow diagram: circles connected by a line, each with a short caption
// underneath. Used to show the shape of a multi-step process at a glance, before the written
// steps below spell out the details.
function FlowDiagram({ steps }: { steps: { label: string; caption: string }[] }) {
  return (
    <div className="my-4 flex items-start rounded-[14px] border border-[#eef1f6] bg-[#fbfcfe] px-5 py-5">
      {steps.map((step, index) => (
        <div key={step.label} className={`flex items-start ${index < steps.length - 1 ? 'flex-1' : ''}`}>
          <div className="flex w-[110px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0d9488] text-[13px] font-extrabold text-white">
              {index + 1}
            </span>
            <span className="text-[12.5px] font-bold text-[#12284a]">{step.label}</span>
            <span className="text-[11px] leading-tight text-[#7c8aa0]">{step.caption}</span>
          </div>
          {index < steps.length - 1 && <div className="mt-4 h-0.5 flex-1 rounded-full bg-[#dbe8f5]" />}
        </div>
      ))}
    </div>
  )
}

// A plain picture of the four times a check-in session uses, so the relationship between "scan
// window" and "event time" is something to look at, not just read about.
function TimingDiagram() {
  const points = [
    { label: 'Scan opens', note: 'Scanner starts accepting check-ins' },
    { label: 'Event starts', note: 'On-time cutoff for Early' },
    { label: 'Event ends', note: 'Shown for reference' },
    { label: 'Scan closes', note: 'Scanner stops accepting check-ins' },
  ]
  return (
    <div className="my-4 rounded-[14px] border border-[#eef1f6] bg-[#fbfcfe] px-5 py-5">
      <div className="relative flex items-start justify-between">
        <div className="absolute top-[11px] right-8 left-8 h-[2px] bg-[#dbe8f5]" />
        {points.map((point) => (
          <div key={point.label} className="relative z-10 flex w-[100px] flex-col items-center gap-1.5 text-center">
            <span className="h-[18px] w-[18px] rounded-full border-2 border-white bg-[#0d9488] shadow-[0_0_0_2px_#dbe8f5]" />
            <span className="text-[12px] font-extrabold text-[#12284a]">{point.label}</span>
            <span className="text-[10.5px] leading-tight text-[#7c8aa0]">{point.note}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function HelpPage() {
  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-7">
        <h1 className="m-0 mb-1.5 text-[28px] font-extrabold tracking-[-0.01em] text-[#1d1d1f] max-[641px]:text-2xl">Help & guide</h1>
      </div>

      <div className="flex min-w-0 items-start gap-6 max-[901px]:flex-col max-[901px]:gap-4">
        <nav
          aria-label="Help topics"
          className="sticky top-[76px] w-[240px] shrink-0 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(15,40,74,0.05)] max-[901px]:static max-[901px]:w-full max-[901px]:overflow-x-auto"
        >
          <span className="hidden px-2.5 py-1 text-[11px] font-bold tracking-[0.04em] text-[#9aa6ba] uppercase max-[901px]:hidden">
            On this page
          </span>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0 max-[901px]:flex-row max-[901px]:gap-1">
            {TOPICS.map((topic) => (
              <li key={topic.id} className="max-[901px]:shrink-0">
                <a
                  href={`#${topic.id}`}
                  className="block rounded-[8px] px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap text-[#6e6e73] no-underline [transition:background-color_150ms_ease,color_150ms_ease] hover:bg-[#f2f5fa] hover:text-[#1d1d1f]"
                >
                  {topic.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 flex-1 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(15,40,74,0.05)] max-[901px]:w-full">
          <GuideSection id="overview" title="Overview">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Fusion Check-In manages students, runs events, and checks people in by QR code. There are three main
              areas, reachable from the top nav.
            </p>
            <Steps
              items={[
                <><strong>Students.</strong> The student directory, adding students one at a time or in bulk, and Fusion Passes.</>,
                <><strong>Events.</strong> Creating events, inviting students, and watching attendance as it happens.</>,
                <><strong>Scanner.</strong> The camera based check-in screen, used on a kiosk device or a staff member's phone.</>,
              ]}
            />
          </GuideSection>

          <GuideSection id="adding-a-student" title="Adding a student">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Go to <strong>Students, then Add student</strong>. Fields marked with a red <span className="text-[#d1453d]">*</span> are
              required. Everything else can be filled in later.
            </p>
            <Steps
              items={[
                <>Choose the <strong>Student type</strong> first: University of Windsor, or Outside student.</>,
                <>University of Windsor students must use their <strong>@uwindsor.ca</strong> email. Outside students can use any email, including a personal one.</>,
                <>Outside students also get an <strong>Institution</strong> field (their school or college name) instead of picking from the UWindsor faculty list.</>,
                'If the email looks like a typo, such as a misspelled domain, the form suggests a correction. Click it to accept, or ignore it if the typed email is correct.',
              ]}
            />
            <Tip>
              Student ID and some other fields can be left blank and filled in later from the student's profile. They
              don't block saving the student.
            </Tip>
          </GuideSection>

          <GuideSection id="importing-students" title="Importing students from a file">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              For adding many students at once, go to <strong>Students, then Import students</strong> and upload a CSV
              or Excel file.
            </p>
            <Steps
              items={[
                "Upload the file. The app tries to automatically match your spreadsheet's columns to the fields it expects (name, email, faculty, and so on).",
                "Review the matched columns. If a column couldn't be matched automatically, you'll be asked to pick which field it corresponds to.",
                <>Use <strong>Smart Import</strong> if your spreadsheet is messy, with inconsistent capitalization or abbreviations. It cleans up values like faculty names automatically and shows what it changed before anything is saved.</>,
                'Check the review screen for any rows flagged with errors, such as a missing required field or a duplicate email, before confirming the import.',
              ]}
            />
            <Tip>Only first name, last name, and email are strictly required columns. Everything else is optional.</Tip>
          </GuideSection>

          <GuideSection id="student-directory" title="Student directory and filters">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              <strong>Students, then Student directory</strong> lists every student. Use the search box to find someone
              by name, email, or student ID.
            </p>
            <Steps
              items={[
                'Use the Status filter to show only Active, Alumni, or Withdrawn students.',
                'Use the Student Type filter to show only University of Windsor students, or only students from a specific outside institution.',
                'Click any student row to open their profile, where their details, including student type and institution, can be edited at any time.',
              ]}
            />
          </GuideSection>

          <GuideSection id="creating-an-event" title="Creating an event">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Go to <strong>Events, then Add event</strong>. The form walks through three steps.
            </p>

            <FlowDiagram
              steps={[
                { label: 'Event details', caption: 'Name and description' },
                { label: 'Schedule', caption: 'Dates, times, sessions' },
                { label: 'Registration', caption: 'Who can check in' },
              ]}
            />

            <Steps
              items={[
                <><strong>Step 1, Event details.</strong> The program name, event type, and an optional description of what students should know.</>,
                <><strong>Step 2, Schedule.</strong> The event's overall start and end date/time, plus one check-in session per day. A session is the real window students scan into.</>,
                <><strong>Step 3, Registration.</strong> Choose who is allowed to check in.</>,
              ]}
            />

            <div className="mt-3 flex flex-col gap-2.5 rounded-[14px] border border-[#eef1f6] bg-[#fbfcfe] p-4">
              <p className="m-0 text-[13px] font-extrabold text-[#12284a]">The three Registration options</p>
              <p className="m-0 text-[13.5px] leading-[1.6] text-[#33415c]">
                <strong>Open.</strong> Any student with a pass can check in. There's no list to manage and no limit.
              </p>
              <p className="m-0 text-[13.5px] leading-[1.6] text-[#33415c]">
                <strong>Limited.</strong> Same as Open, but with a capacity number. Once that many students have
                checked in, the event is treated as closed and no one else can check in.
              </p>
              <p className="m-0 text-[13.5px] leading-[1.6] text-[#33415c]">
                <strong>Invite-only.</strong> Only students on the invite list can check in. Picking this option opens
                an invite list right there in Step 3, where students are searched for and added. If a student isn't
                in the directory yet, Add new student creates and invites them in one step. More students can also be
                added later, after the event is created, from its Invitees tab.
              </p>
            </div>

            <h3 className="m-0 mt-5 mb-1.5 text-[14px] font-extrabold text-[#1d1d1f]">Timing, explained</h3>
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Each session has two separate pairs of times. It helps to picture them as a line.
            </p>
            <TimingDiagram />
            <p className="m-0 text-[13px] leading-[1.6] text-[#56617a]">
              <strong>Scan opens</strong> and <strong>Scan closes</strong> are when the scanner actually accepts a
              check-in. <strong>Event starts</strong> and <strong>Event ends</strong> are the event's real schedule,
              used to label an arrival Early, On time, or Late. A short grace period after Event starts, called
              "Late after," decides exactly when On time becomes Late.
            </p>
          </GuideSection>

          <GuideSection id="inviting-students" title="Inviting students to an event">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              For invite-only events, open the event and go to its <strong>Invitees</strong> tab.
            </p>
            <Steps
              items={[
                'Search for students by name or email and add them to the invite list.',
                'Only invited students can check in for that event.',
                'More invitees can be added at any time, before or during the event.',
                "If a student isn't in the directory yet, use Add new student right on this screen to create them and invite them in one step.",
              ]}
            />
          </GuideSection>

          <GuideSection id="checking-in" title="Checking students in">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Check-in happens through the camera based QR scanner, in one of two modes.
            </p>
            <Steps
              items={[
                <><strong>Kiosk mode.</strong> A device left propped up at the entrance, signed in with the shared kiosk login at <strong>/kiosk</strong>, that students scan their own pass against.</>,
                <><strong>Staff mode.</strong> A staff member's own phone or laptop, signed in with their own account, used to scan passes by hand. Useful for a smaller or supervised check-in table.</>,
              ]}
            />
            <Tip>
              If a scan fails, or the student doesn't have their pass handy, they can usually still be found and
              checked in manually by searching their name on the event's attendee list.
            </Tip>
          </GuideSection>

          <GuideSection id="fusion-passes" title="Fusion Passes (QR codes)">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Every student gets a printable Fusion Pass, a PDF with their own unique QR code, used for check-in at
              every event. Find these under <strong>Students, then Fusion Passes</strong>, where a student can be
              looked up to print or re-download their pass, or passes can be generated in bulk for many students at
              once.
            </p>
          </GuideSection>

          <GuideSection id="monitoring-analytics" title="Live monitoring and reports">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              While an event is running, open it to see a live feed of who has checked in, in real time, along with
              each arrival's status (Early, On time, or Late). After an event ends, its report shows attendance by
              day and session, no-shows, and students who joined partway through, all exportable as a CSV. For
              directory-wide trends, see <strong>Students, then Student analytics</strong>.
            </p>
          </GuideSection>

          <GuideSection id="staff-accounts" title="Staff accounts and roles">
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              Manage who has access from <strong>Settings, then Staff & Access</strong>, opened from the account menu
              in the top right.
            </p>
            <Steps
              items={[
                <><strong>Admin</strong> accounts can manage events and students, and reach every page in this guide.</>,
                <><strong>Kiosk/Staff</strong> accounts can only use the scanner. They can't edit students or events.</>,
                "An account can't remove itself from this list, as a safeguard against accidentally losing access.",
              ]}
            />
          </GuideSection>

          <GuideSection id="troubleshooting" title="Troubleshooting and FAQ">
            <p className="m-0 mb-1 text-[14px] font-bold text-[#1d1d1f]">A student's email was rejected.</p>
            <p className="m-0 mb-3 text-[14px] leading-[1.6] text-[#33415c]">
              University of Windsor students must use an @uwindsor.ca email. If the student isn't from UWindsor, set
              their Student type to "Outside student" first. Any email is then accepted.
            </p>
            <p className="m-0 mb-1 text-[14px] font-bold text-[#1d1d1f]">The scanner isn't reading a QR code.</p>
            <p className="m-0 mb-3 text-[14px] leading-[1.6] text-[#33415c]">
              Make sure there's enough light and the code isn't glared over or creased. If it still won't scan, search
              for the student by name on the event's attendee list and check them in manually instead.
            </p>
            <p className="m-0 mb-1 text-[14px] font-bold text-[#1d1d1f]">An import row shows an error.</p>
            <p className="m-0 text-[14px] leading-[1.6] text-[#33415c]">
              The review screen explains what's wrong with that row, such as a missing field or a duplicate email. Fix
              it in the source spreadsheet and re-upload, or correct it directly on the review screen if that's
              offered for that error.
            </p>
          </GuideSection>
        </div>
      </div>
    </div>
  )
}
