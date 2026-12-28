export type LegalSection = {
  readonly id: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
};

export type LegalPageContent = {
  readonly pageTitle: string;
  readonly heading: string;
  readonly updatedLabel: string;
  readonly intro: string;
  readonly sections: readonly LegalSection[];
};

export const PRIVACY_COPY: LegalPageContent = {
  pageTitle: "Privacy Policy",
  heading: "Privacy Policy",
  updatedLabel: "Last updated: December 2026",
  intro:
    "This page explains what personal information Living Spring Baptist Church collects, why we keep it and how you can ask us to update or remove it.",
  sections: [
    {
      id: "public-site",
      heading: "Using this public website",
      paragraphs: [
        "You can read announcements, the quote of the week, service times and church information without creating an account or signing in.",
        "This site stores only your light or dark theme preference in your browser. It does not display member personal details, attendance records or giving records.",
      ],
    },
    {
      id: "member-data",
      heading: "Information the church keeps for ministry",
      paragraphs: [
        "When you register as a member or complete a visitor card with your consent, the church office records basic contact and household details so pastors and leaders can care for you and keep you informed about church life.",
        "If you choose to share them, the church may also keep your date of birth, department participation, attendance and giving records inside a private staff system protected by role-based access and two-factor authentication.",
      ],
    },
    {
      id: "children",
      heading: "Children and young people",
      paragraphs: [
        "Records for people under 18 are restricted to authorized pastoral, office and children's ministry leaders. Children's personal details are never published on this public website.",
      ],
    },
    {
      id: "security",
      heading: "How we protect and keep records",
      paragraphs: [
        "Staff access is limited to what each role needs, every change to member and financial records is logged in an audit trail, and data is transmitted over encrypted HTTPS connections.",
        "We keep records only as long as needed for pastoral care, safeguarding and financial accountability. Financial audit records are retained for at least seven years.",
      ],
    },
    {
      id: "your-choices",
      heading: "Your choices and requests",
      paragraphs: [
        "You may opt out of church messages at any time, ask to review the details the church holds about you, or request a correction or removal by speaking with the church office during service hours or contacting the church secretary.",
      ],
    },
  ],
};

export const TERMS_COPY: LegalPageContent = {
  pageTitle: "Terms of Use",
  heading: "Terms of Use",
  updatedLabel: "Last updated: December 2026",
  intro:
    "By browsing the Living Spring Baptist Church public website, you agree to use it respectfully and in line with these terms.",
  sections: [
    {
      id: "purpose",
      heading: "Purpose of this website",
      paragraphs: [
        "This website shares church news, the quote of the week, service times and general information for members, visitors and the wider community.",
      ],
    },
    {
      id: "accuracy",
      heading: "Content and schedule updates",
      paragraphs: [
        "Church staff do their best to keep announcements, service times and location details accurate and up to date. Schedules may occasionally change for special services or public holidays, so please check back before travelling.",
      ],
    },
    {
      id: "acceptable-use",
      heading: "Acceptable use",
      paragraphs: [
        "Please use this site only for lawful purposes and do not attempt to disrupt the service, probe private systems or copy church branding in a way that misleads others.",
      ],
    },
    {
      id: "external-links",
      heading: "Links to other websites",
      paragraphs: [
        "Announcements or church resources may link to external websites such as video platforms. Those sites operate independently and follow their own privacy policies and terms.",
      ],
    },
    {
      id: "contact",
      heading: "Questions about these terms",
      paragraphs: [
        "If you notice an error or have a question about anything published here, please speak with the church office or leadership team.",
      ],
    },
  ],
};
