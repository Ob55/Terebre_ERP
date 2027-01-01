import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft } from 'lucide-react'
import logo from '@/public/brand/logo.png'

export const metadata = {
  title: 'Privacy Policy',
  description: 'How Terebra Agri Services Ltd handles your personal and health data.',
}

const h2 = 'mt-10 text-xl font-semibold text-foreground'
const h3 = 'mt-6 text-base font-semibold text-foreground'
const p = 'mt-3 text-[15px] leading-relaxed text-muted-foreground'
const ul = 'mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted-foreground'
const table = 'mt-4 w-full text-sm'
const th = 'border-b px-3 py-2 text-left font-medium text-foreground'
const td = 'border-b px-3 py-2 text-muted-foreground'

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-4">
          <Link href="/" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ArrowLeft className="size-4" />
          </Link>
          <Image src={logo} alt="Terebra" className="h-7 w-auto" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 pb-20 pt-10">
        <p className="text-sm font-medium text-[#3F7A22]">Legal</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Version 2.0 &middot; Effective 1 January 2027 &middot; Last updated 1 January 2027
        </p>

        <p className={p}>
          This policy explains what personal data Terebra Agri Services Ltd collects through its website
          (<strong>terebra.africa</strong>), customer portal (<strong>erp-system.terebra.africa/portal</strong>),
          business management system, online shop, and when you contact us. It covers why we collect it,
          who we share it with, how long we keep it, and the rights you hold under Kenya&apos;s Data Protection
          Act, 2019 and the Data Protection (General) Regulations, 2021.
        </p>

        {/* 1. WHO WE ARE */}
        <h2 className={h2}>1. Who we are</h2>
        <p className={p}>
          <strong>Terebra Agri Services Ltd</strong> (company number PVT-OD16985J), trading as TereBra,
          of Sharp Center, off Wambui Road, Muthaiga, Nairobi (P.O. Box 65551-00607, Kamiti), Kenya,
          is the data controller for the personal data described in this policy.
        </p>
        <p className={p}>
          TereBra operates through three brands: <strong>TereBra AgriServices</strong> (land restoration,
          nurseries and consultancy), <strong>TereBra Botanicals</strong> (teas and herbal wellness products),
          and <strong>Uzima Farm Shops</strong>.
        </p>
        <p className={p}>
          We have applied to the Office of the Data Protection Commissioner (ODPC) to register as a
          data controller and processor. Our registration number will be published here once issued.
        </p>
        <p className={p}>
          <strong>Data Protection Contact:</strong> info@terebra.africa or +254 726 535 597
          (Monday to Friday, 8 am to 5 pm EAT).
        </p>

        {/* 2. WHAT THIS POLICY COVERS */}
        <h2 className={h2}>2. What this policy covers</h2>
        <p className={p}>This policy covers personal data we receive through:</p>
        <ul className={ul}>
          <li>Our public website at terebra.africa, its forms, and online shop</li>
          <li>The <strong>Terebra Botanicals Customer Portal</strong>, where you register an account,
            share health information, order products, book appointments, and view invoices</li>
          <li>Our internal business management system (ERP), used by our staff</li>
          <li>M-Pesa payments</li>
          <li>Direct contact by email, phone, or WhatsApp</li>
        </ul>
        <p className={p}>
          Purchases made in person at an Uzima Farm Shop and our Knowledge Keepers work fall outside
          this policy (see Section 14 below).
        </p>

        {/* 3. WHAT WE COLLECT */}
        <h2 className={h2}>3. What we collect</h2>

        <h3 className={h3}>3.1 Account and profile data</h3>
        <p className={p}>When you register for the Customer Portal, we collect:</p>
        <ul className={ul}>
          <li>Full name, date of birth, gender, phone number, email address, and location</li>
          <li>A password you create (stored only in hashed form; we cannot read it)</li>
        </ul>

        <h3 className={h3}>3.2 Health and wellness data</h3>
        <p className={p}>
          Under the Data Protection Act, 2019, health data is <strong>sensitive personal data</strong>.
          We collect it only with your explicit consent. Through the Customer Portal, you may choose to share:
        </p>
        <ul className={ul}>
          <li>Current health conditions and how you are feeling</li>
          <li>Medications you are taking</li>
          <li>Family medical history and predispositions</li>
          <li>Weight, height, BMI, and weight targets</li>
          <li>Wellness goals (e.g. weight loss, improved sleep, pain management)</li>
          <li>Diet plans and nutritional information prepared for you</li>
          <li>Custom herbal formula requests and the health context you provide for them</li>
        </ul>
        <p className={p}>
          This data is collected to help our wellness consultants (including Dr Githae and our
          nutritionist) provide personalised care. You give explicit consent during registration by
          agreeing that the Terebra care team may read your health information and contact you about it.
          You may withdraw this consent at any time (see Section 10).
        </p>

        <h3 className={h3}>3.3 Order and payment data</h3>
        <ul className={ul}>
          <li>Products you order, quantities, amounts, delivery preferences, and delivery address</li>
          <li>Invoice records, payment status, and payment history</li>
          <li>M-Pesa payment details returned to us: receipt number, amount, date, paying phone number,
            and transaction status. <strong>We never see or store your M-Pesa PIN</strong>; you enter
            it only on your own phone.</li>
        </ul>

        <h3 className={h3}>3.4 Appointment data</h3>
        <ul className={ul}>
          <li>Appointment bookings: the consultant you choose, your preferred date and time, and any
            notes you include about the reason for the appointment</li>
        </ul>

        <h3 className={h3}>3.5 Contact and enquiry data</h3>
        <ul className={ul}>
          <li>Contact form submissions: name, email, organisation (optional), phone number (optional),
            enquiry type, and your message</li>
          <li>Consultation form submissions: name, email, phone, service, land location (optional),
            and additional details</li>
          <li>Feedback submitted through the portal</li>
          <li>Email, phone, and WhatsApp conversations</li>
        </ul>

        <h3 className={h3}>3.6 Technical data</h3>
        <ul className={ul}>
          <li>Standard server request logs: IP address, browser type, operating system, pages visited,
            and timestamps. Our hosting providers keep these for security and reliability.</li>
          <li>Authentication tokens stored in your browser to keep you signed in</li>
        </ul>

        <p className={p}>
          We do not buy personal data from third parties. We do not use cookies for advertising or
          behavioural tracking.
        </p>

        {/* 4. HOW WE USE IT */}
        <h2 className={h2}>4. How we use your data and our lawful basis</h2>
        <p className={p}>
          The Data Protection Act, 2019 requires a lawful basis for each use. Here is how we use your data:
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className={table}>
            <thead>
              <tr className="bg-muted/50">
                <th className={th}>Purpose</th>
                <th className={th}>Lawful basis</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className={td}>Create and maintain your Customer Portal account</td><td className={td}>Performance of our contract with you</td></tr>
              <tr><td className={td}>Provide personalised wellness consultations and recommendations based on your health data</td><td className={td}>Your explicit consent (given at registration)</td></tr>
              <tr><td className={td}>Prepare diet plans and custom herbal formulas</td><td className={td}>Your explicit consent; performance of contract</td></tr>
              <tr><td className={td}>Process and deliver shop orders, send M-Pesa payment prompts, and confirm payment</td><td className={td}>Performance of our contract with you</td></tr>
              <tr><td className={td}>Book and manage appointments with our consultants</td><td className={td}>Performance of our contract with you</td></tr>
              <tr><td className={td}>Generate invoices, receipts, and financial records</td><td className={td}>Performance of contract; legal obligation (tax law)</td></tr>
              <tr><td className={td}>Answer your enquiries and route them to the right team</td><td className={td}>Your consent; legitimate interest in responding</td></tr>
              <tr><td className={td}>Keep business, tax, and accounting records</td><td className={td}>Legal obligation (Tax Procedures Act)</td></tr>
              <tr><td className={td}>Keep our systems secure and detect fraud</td><td className={td}>Legitimate interest in protecting our customers and business</td></tr>
              <tr><td className={td}>Improve our products and services based on aggregate, anonymised usage patterns</td><td className={td}>Legitimate interest</td></tr>
            </tbody>
          </table>
        </div>

        <p className={p}>
          We do not make decisions about you by automated means alone and we do not profile you.
          We send marketing only to people who have asked for it. Every marketing message tells you
          how to opt out.
        </p>

        {/* 5. HEALTH DATA SAFEGUARDS */}
        <h2 className={h2}>5. Special protections for health data</h2>
        <p className={p}>
          Health data is classified as sensitive personal data under Section 2 of the Data Protection
          Act, 2019. We apply additional safeguards:
        </p>
        <ul className={ul}>
          <li><strong>Explicit consent:</strong> We collect health data only after you give clear,
            informed consent during registration or when updating your health profile</li>
          <li><strong>Purpose limitation:</strong> Health data is used only for wellness consultations,
            diet planning, custom formulas, and appointment preparation. It is never used for marketing
            or shared with third parties for their own purposes.</li>
          <li><strong>Access controls:</strong> Only authorised members of the Terebra care team
            (our consultants, nutritionist, and care staff) can view your health records. Administrative
            and finance staff cannot access your health data.</li>
          <li><strong>Encryption:</strong> Health data is encrypted in transit (TLS/HTTPS) and at rest
            in our database</li>
          <li><strong>Separation:</strong> Your health data is stored separately from your financial
            and order data in our systems</li>
          <li><strong>Right to withdraw:</strong> You may withdraw consent for health data processing
            at any time. We will then stop processing your health data for wellness consultations,
            though we may retain anonymised records where required by law.</li>
          <li><strong>Data Protection Impact Assessment:</strong> We have conducted a DPIA for our
            health data processing activities, as required for high-risk processing under the
            Data Protection Act</li>
        </ul>

        {/* 6. COOKIES AND TRACKING */}
        <h2 className={h2}>6. Cookies and tracking</h2>
        <p className={p}>
          Our website and Customer Portal use only <strong>strictly necessary</strong> cookies and
          browser storage:
        </p>
        <ul className={ul}>
          <li><strong>Authentication tokens:</strong> Keep you signed in to the Customer Portal.
            These are session-based and expire when you sign out or after a period of inactivity.</li>
          <li><strong>Shopping basket:</strong> Temporarily stores your basket contents while you shop.
            Clears when your session ends.</li>
        </ul>
        <p className={p}>
          We do not use analytics cookies, advertising trackers, or third-party tracking scripts.
          If we ever add non-essential cookies, we will update this policy and ask for your consent first.
        </p>

        {/* 7. WHO WE SHARE IT WITH */}
        <h2 className={h2}>7. Who we share your data with</h2>
        <p className={p}>
          We share personal data only where necessary, and only with the following parties under
          written contracts that require them to keep it confidential and secure:
        </p>

        <h3 className={h3}>7.1 Service providers (data processors)</h3>
        <ul className={ul}>
          <li><strong>Supabase Inc.</strong> (database hosting): stores your account, health, order,
            and appointment data in a secured PostgreSQL database</li>
          <li><strong>Vercel Inc.</strong> (website and portal hosting): hosts our website and Customer
            Portal; keeps standard request logs</li>
          <li><strong>Google LLC</strong> (Google Workspace): hosts our email</li>
          <li><strong>Safaricom PLC</strong> (M-Pesa Daraja): sends the M-Pesa payment prompt to your
            phone and confirms payment to us</li>
          <li><strong>Delivery riders/couriers:</strong> receive only your name, phone number, and
            delivery address for the purpose of delivering your order</li>
        </ul>

        <h3 className={h3}>7.2 Independent controllers</h3>
        <ul className={ul}>
          <li><strong>Safaricom PLC:</strong> for your own M-Pesa account (under Safaricom&apos;s
            privacy policy)</li>
          <li><strong>KCB Bank Kenya:</strong> receives our payment settlements</li>
          <li><strong>WhatsApp (Meta):</strong> if you choose to communicate with us via WhatsApp</li>
        </ul>

        <h3 className={h3}>7.3 Authorities and advisers</h3>
        <ul className={ul}>
          <li>The Kenya Revenue Authority, courts, regulators, or law enforcement where the law
            requires disclosure</li>
          <li>Our professional advisers, who owe a duty of confidentiality</li>
        </ul>

        <h3 className={h3}>7.4 Business transfers</h3>
        <p className={p}>
          If we reorganise, merge, or sell part of our business, the new owner must protect your data
          as this policy describes. We will notify you before any such transfer.
        </p>

        <p className={p}>
          We do not sell personal data. We do not share it with anyone for their own marketing purposes.
        </p>

        {/* 8. TRANSFERS OUTSIDE KENYA */}
        <h2 className={h2}>8. Transfers outside Kenya</h2>
        <p className={p}>
          Some of our service providers store or process data outside Kenya, including in the United
          States and European Union:
        </p>
        <ul className={ul}>
          <li><strong>Supabase Inc.</strong> (United States)</li>
          <li><strong>Vercel Inc.</strong> (United States and global edge network)</li>
          <li><strong>Google LLC</strong> (global data centres)</li>
          <li><strong>WhatsApp / Meta</strong> (United States)</li>
        </ul>
        <p className={p}>
          We transfer data abroad only as Sections 48 to 50 of the Data Protection Act and Part VI of
          the Data Protection (General) Regulations allow. We rely on each provider&apos;s data processing
          agreements, standard contractual clauses, and security certifications (such as SOC 2 Type II)
          as appropriate safeguards. You may request details of these safeguards by contacting us.
        </p>

        {/* 9. HOW LONG WE KEEP IT */}
        <h2 className={h2}>9. How long we keep your data</h2>
        <div className="mt-4 overflow-x-auto">
          <table className={table}>
            <thead>
              <tr className="bg-muted/50">
                <th className={th}>Data type</th>
                <th className={th}>Retention period</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className={td}>Customer Portal account and profile</td><td className={td}>As long as your account is active, plus 2 years after closure</td></tr>
              <tr><td className={td}>Health and wellness data</td><td className={td}>As long as you are an active customer, or until you withdraw consent. Anonymised summaries may be kept longer for service improvement.</td></tr>
              <tr><td className={td}>Orders, invoices, and payment records</td><td className={td}>At least 7 years (Tax Procedures Act; CBK/Safaricom requirements)</td></tr>
              <tr><td className={td}>Appointment records</td><td className={td}>2 years after the appointment</td></tr>
              <tr><td className={td}>Enquiries not leading to engagement</td><td className={td}>24 months after last contact</td></tr>
              <tr><td className={td}>Waitlist details</td><td className={td}>Until products are available or you ask to be removed</td></tr>
              <tr><td className={td}>Consent records</td><td className={td}>As long as we hold the data the consent covers</td></tr>
              <tr><td className={td}>Server request logs</td><td className={td}>No more than 30 days</td></tr>
              <tr><td className={td}>M-Pesa transaction logs</td><td className={td}>7 years (CBK and Safaricom requirements)</td></tr>
              <tr><td className={td}>Marketing consent logs</td><td className={td}>Duration of consent plus 1 year</td></tr>
              <tr><td className={td}>Staff and ERP user records</td><td className={td}>Duration of employment plus 7 years</td></tr>
            </tbody>
          </table>
        </div>
        <p className={p}>
          When a retention period ends, we delete the data or anonymise it so that it no longer
          identifies you.
        </p>

        {/* 10. YOUR RIGHTS */}
        <h2 className={h2}>10. Your rights</h2>
        <p className={p}>
          Under the Data Protection Act, 2019, you have the right to:
        </p>
        <ul className={ul}>
          <li><strong>Be informed:</strong> Know how we use your personal data, as this policy explains</li>
          <li><strong>Access:</strong> Get a copy of the personal data we hold about you</li>
          <li><strong>Rectification:</strong> Have incorrect or incomplete data corrected</li>
          <li><strong>Erasure:</strong> Have your data deleted (subject to legal retention requirements)</li>
          <li><strong>Object:</strong> Object to or restrict how we use your data</li>
          <li><strong>Portability:</strong> Receive your data in a structured, commonly used,
            machine-readable format</li>
          <li><strong>No automated decisions:</strong> Not be subject to decisions based solely on
            automated processing</li>
          <li><strong>Withdraw consent:</strong> Withdraw your consent at any time. Withdrawal does
            not affect anything we did before you withdrew it.</li>
        </ul>

        <h3 className={h3}>How to exercise your rights</h3>
        <p className={p}>
          Write to <strong>info@terebra.africa</strong> or call <strong>+254 726 535 597</strong>.
          We may ask you to confirm your identity first. We respond free of charge within:
        </p>
        <ul className={ul}>
          <li><strong>7 days</strong> for a copy of your data</li>
          <li><strong>14 days</strong> to correct, delete, restrict, or stop using your data</li>
          <li><strong>30 days</strong> for a portable copy of your data</li>
        </ul>
        <p className={p}>
          If we cannot meet a request, we will tell you why. You may also update some of your data
          directly through the &quot;My Account&quot; section of the Customer Portal.
        </p>

        <h3 className={h3}>Complaints</h3>
        <p className={p}>
          If you are unhappy with how we have handled your data, you may complain to the{' '}
          <strong>Office of the Data Protection Commissioner, Kenya</strong>: P.O. Box 1440-00100,
          Nairobi; complaints@odpc.go.ke; www.odpc.go.ke.
        </p>

        {/* 11. DATA SECURITY */}
        <h2 className={h2}>11. How we protect your data</h2>
        <ul className={ul}>
          <li>All connections to our website and portal use <strong>HTTPS/TLS encryption</strong></li>
          <li>Passwords are stored using industry-standard hashing (bcrypt); we cannot read them</li>
          <li>Database access is controlled by <strong>Row-Level Security (RLS)</strong> policies:
            customers can see only their own data</li>
          <li>Health data is accessible only to authorised care team members</li>
          <li>M-Pesa payments run through Safaricom&apos;s secure Daraja API; your PIN never reaches us</li>
          <li>Our hosting providers maintain SOC 2 Type II certification and conduct regular
            security audits</li>
          <li>Staff access to the ERP is role-based: team members see only the data they need
            for their function</li>
        </ul>
        <p className={p}>
          No system is perfectly secure. If a breach puts your data at risk, we will notify the
          Data Protection Commissioner within 72 hours of becoming aware of it and inform you without
          undue delay where the Act requires.
        </p>

        {/* 12. CHILDREN */}
        <h2 className={h2}>12. Children</h2>
        <p className={p}>
          Our website, online shop, and Customer Portal are intended for adults (18 years and above).
          We do not knowingly collect personal data from anyone under 18. If you believe a child has
          registered an account or provided their details, contact us and we will delete the data
          promptly.
        </p>

        {/* 13. STAFF AND ERP DATA */}
        <h2 className={h2}>13. Staff and business system data</h2>
        <p className={p}>
          Our business management system (ERP) processes staff data including names, contact details,
          roles, and work activity logs. Staff data is:
        </p>
        <ul className={ul}>
          <li>Processed on the basis of our employment contract and legal obligations</li>
          <li>Accessible only to authorised administrators based on role permissions</li>
          <li>Retained for the duration of employment plus 5 years for statutory compliance</li>
          <li>Subject to the same security measures described in Section 11</li>
        </ul>

        {/* 14. INDIGENOUS KNOWLEDGE */}
        <h2 className={h2}>14. Indigenous knowledge</h2>
        <p className={p}>
          Our Knowledge Keepers work gathers traditional knowledge that elders and communities share
          with us only with their free, prior, and informed consent, under separate agreements that
          set out how that knowledge is held and used. This website does not collect that knowledge,
          and this policy does not cover it.
        </p>

        {/* 15. CHANGES */}
        <h2 className={h2}>15. Changes to this policy</h2>
        <p className={p}>
          When this policy changes, we will update the version number and date at the top. Where a
          change is significant, we will notify anyone whose data we hold before the change takes
          effect. Previous versions of this policy are available on request.
        </p>

        {/* 16. CONTACT */}
        <h2 className={h2}>16. Contact us</h2>
        <div className="mt-4 rounded-xl border bg-muted/30 p-5 text-sm leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Terebra Agri Services Ltd</p>
          <p className="mt-1">Sharp Center, off Wambui Road, Muthaiga, Nairobi</p>
          <p>P.O. Box 65551-00607, Kamiti, Kenya</p>
          <p className="mt-2">
            Email: <strong>info@terebra.africa</strong>
          </p>
          <p>
            Phone and WhatsApp: <strong>+254 726 535 597</strong> (Monday to Friday, 8 am to 5 pm EAT)
          </p>
          <p className="mt-2">
            Website: <strong>www.terebra.africa</strong>
          </p>
        </div>

        <div className="mt-12 border-t pt-6 text-center text-xs text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Terebra Agri Services Ltd. All rights reserved.</p>
          <p className="mt-1 italic">Quantum Wellness, from nature to soul.</p>
        </div>
      </main>
    </div>
  )
}
