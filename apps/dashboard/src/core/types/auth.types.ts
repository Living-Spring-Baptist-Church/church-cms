/** What the enrolment screen shows. The secret and QR code reach only the person enrolling. */
export type EnrolmentView = {
  readonly factorId: string;
  readonly qrCodeDataUri: string;
  readonly secret: string;
};

/** Why the visitor is on the login page, shown above the password form. */
export type LoginNotice = "none" | "idle" | "password_set";
