"use client";

type StaffDetailsButtonProps = {
  fullName: string;
  onOpen: () => void;
};

/** The staff member's name, styled as a link, that opens their details. Focus comes back here on close. */
export function StaffDetailsButton({ fullName, onOpen }: StaffDetailsButtonProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="min-h-11 cursor-pointer text-left text-link underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {fullName}
    </button>
  );
}
