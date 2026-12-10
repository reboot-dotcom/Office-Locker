
"use client";

import { useEffect, useState, type FormEvent } from "react";

interface Profile {
  id: string;
  staff_id: string;
  full_name: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
}

interface Feedback {
  type: "success" | "error";
  message: string;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-700 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100 disabled:text-slate-500";

const buttonClass =
  "rounded-lg bg-[#14243d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50";

const cardClass =
  "rounded-xl border border-slate-200 bg-white p-6 shadow-sm";

function FeedbackMessage({
  feedback,
}: {
  feedback: Feedback | null;
}) {
  if (!feedback) return null;

  return (
    <div
      role={feedback.type === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${
        feedback.type === "success"
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {feedback.message}
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${label.toLowerCase()}`}
          autoComplete={autoComplete}
          disabled={disabled}
          className={`${inputClass} pr-20`}
          required
        />

        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={`${visible ? "Hide" : "Show"} ${label}`}
          aria-pressed={visible}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

export default function StaffProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [profileFeedback, setProfileFeedback] =
    useState<Feedback | null>(null);

  const [passwordFeedback, setPasswordFeedback] =
    useState<Feedback | null>(null);

  // Load staff profile
  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        setLoading(true);
        setLoadError("");

        const response = await fetch("/api/staff/profile", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok || !data.success || !data.profile) {
          throw new Error(
            data.error || data.message || "Failed to load profile."
          );
        }

        setProfile(data.profile);
        setFullName(data.profile.full_name);
        setPhone(data.profile.phone || "");
      } catch (error) {
        if (controller.signal.aborted) return;

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your profile."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => controller.abort();
  }, []);

  // Detect unsaved profile changes
  const hasProfileChanges =
    profile !== null &&
    (fullName.trim() !== profile.full_name ||
      phone.trim() !== (profile.phone || ""));

  // Password requirements
  const passwordRequirements = [
    {
      label: "At least 8 characters",
      met: newPassword.length >= 8,
    },
    {
      label: "At least one uppercase letter",
      met: /[A-Z]/.test(newPassword),
    },
    {
      label: "At least one lowercase letter",
      met: /[a-z]/.test(newPassword),
    },
    {
      label: "At least one number",
      met: /[0-9]/.test(newPassword),
    },
    {
      label: "At least one special character",
      met: /[^A-Za-z0-9\s]/.test(newPassword),
    },
    {
      label: "Maximum 72 UTF-8 bytes",
      met:
        newPassword.length > 0 &&
        new TextEncoder().encode(newPassword).length <= 72,
    },
  ];

  const meetsPasswordRequirements =
    passwordRequirements.every((requirement) => requirement.met);

  const passwordsMatch =
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  const canChangePassword =
    currentPassword.length > 0 &&
    meetsPasswordRequirements &&
    passwordsMatch &&
    currentPassword !== newPassword &&
    !changingPassword;

  // Update personal information
  async function handleUpdateProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!profile || !hasProfileChanges || savingProfile) return;

    setProfileFeedback(null);

    if (fullName.trim().length < 2) {
      setProfileFeedback({
        type: "error",
        message: "Please enter a valid full name.",
      });
      return;
    }

    try {
      setSavingProfile(true);

      const response = await fetch("/api/staff/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || data.message || "Failed to update profile."
        );
      }

      // Use the updated profile returned by the API.
      // If PATCH does not return it, retrieve the latest profile.
      let updatedProfile = data.profile;

      if (!updatedProfile) {
        const refreshResponse = await fetch("/api/staff/profile", {
          cache: "no-store",
        });

        const refreshData = await refreshResponse.json();

        if (
          !refreshResponse.ok ||
          !refreshData.success ||
          !refreshData.profile
        ) {
          setProfileFeedback({
            type: "success",
            message:
              "Profile saved. Refresh this page to view the latest information.",
          });
          return;
        }

        updatedProfile = refreshData.profile;
      }

      setProfile(updatedProfile);
      setFullName(updatedProfile.full_name);
      setPhone(updatedProfile.phone || "");

      setProfileFeedback({
        type: "success",
        message: data.message || "Profile updated successfully.",
      });
    } catch (error) {
      setProfileFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  // Reset unsaved profile changes
  function handleResetProfile() {
    if (!profile) return;

    setFullName(profile.full_name);
    setPhone(profile.phone || "");
    setProfileFeedback(null);
  }

  // Change staff password
  async function handleChangePassword(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!canChangePassword) return;

    setPasswordFeedback(null);

    try {
      setChangingPassword(true);

      const response = await fetch("/api/staff/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || data.message || "Failed to change password."
        );
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setPasswordFeedback({
        type: "success",
        message: data.message || "Password changed successfully.",
      });
    } catch (error) {
      setPasswordFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  // Format registration date in Malaysian time
  function formatDate(date: string) {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "Not available";

    return new Intl.DateTimeFormat("en-MY", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kuala_Lumpur",
    }).format(parsedDate);
  }

  // Generate profile initials
  function getInitials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("");
  }

  // Loading state
  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          My Profile
        </h1>

        <div className={cardClass}>
          <div className="flex items-center gap-3">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-slate-800" />

            <p className="text-sm text-slate-500">
              Loading your profile...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError || !profile) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-bold text-slate-900">
          My Profile
        </h1>

        <div className={cardClass}>
          <p role="alert" className="mb-4 text-sm text-red-600">
            {loadError || "Profile not found."}
          </p>

          <button
            onClick={() => window.location.reload()}
            className={buttonClass}
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">

      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          My Profile
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Manage your personal information and account security.
        </p>
      </div>

      {/* Profile overview */}
      <div className={cardClass}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#14243d] text-2xl font-bold text-white">
            {getInitials(profile.full_name)}
          </div>

          <div className="flex-1">
            <h2 className="text-xl font-bold text-slate-900">
              {profile.full_name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {profile.staff_id} · Staff Member
            </p>

            <span
              className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                profile.is_active
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {profile.is_active
                ? "Active Account"
                : "Inactive Account"}
            </span>
          </div>

          <div className="border-t border-slate-200 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <p className="text-xs text-slate-500">
              Member Since
            </p>

            <p className="mt-1 text-sm font-semibold text-slate-800">
              {formatDate(profile.created_at)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">

        {/* Left column */}
        <div className="space-y-6 xl:col-span-2">

          {/* Personal information */}
          <section className={cardClass}>
            <div className="mb-6 border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Personal Information
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View and update your personal details.
              </p>
            </div>

            <form
              onSubmit={handleUpdateProfile}
              className="space-y-5"
            >
              <FeedbackMessage feedback={profileFeedback} />

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                <div>
                  <label
                    htmlFor="staff-id"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Staff ID
                  </label>

                  <input
                    id="staff-id"
                    value={profile.staff_id}
                    disabled
                    className={inputClass}
                  />

                  <p className="mt-1 text-xs text-slate-400">
                    Your staff ID cannot be changed.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="full-name"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Full Name
                  </label>

                  <input
                    id="full-name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setProfileFeedback(null);
                    }}
                    disabled={savingProfile}
                    className={inputClass}
                    autoComplete="name"
                    placeholder="Enter your full name"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="phone"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Phone Number
                  </label>

                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setProfileFeedback(null);
                    }}
                    disabled={savingProfile}
                    className={inputClass}
                    autoComplete="tel"
                    placeholder="Enter your phone number"
                  />

                  <p className="mt-1 text-xs text-slate-400">
                    Optional contact information.
                  </p>
                </div>
              </div>

              {hasProfileChanges && (
                <p className="text-sm text-amber-600">
                  You have unsaved changes.
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={handleResetProfile}
                  disabled={!hasProfileChanges || savingProfile}
                  className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!hasProfileChanges || savingProfile}
                  className={buttonClass}
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>

          {/* Change password */}
          <section className={cardClass}>
            <div className="mb-6 border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Change Password
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Update your password to keep your account secure.
              </p>
            </div>

            <form
              onSubmit={handleChangePassword}
              className="space-y-5"
            >
              <FeedbackMessage feedback={passwordFeedback} />

              <PasswordInput
                id="current-password"
                label="Current Password"
                value={currentPassword}
                onChange={(value) => {
                  setCurrentPassword(value);
                  setPasswordFeedback(null);
                }}
                autoComplete="current-password"
                disabled={changingPassword}
              />

              <PasswordInput
                id="new-password"
                label="New Password"
                value={newPassword}
                onChange={(value) => {
                  setNewPassword(value);
                  setPasswordFeedback(null);
                }}
                autoComplete="new-password"
                disabled={changingPassword}
              />

              {/* Live password requirements */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-700">
                  Password Requirements
                </h3>

                <div className="space-y-2">
                  {passwordRequirements.map((requirement) => (
                    <div
                      key={requirement.label}
                      className={`flex items-center gap-2 text-sm ${
                        requirement.met
                          ? "text-green-700"
                          : "text-slate-500"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                          requirement.met
                            ? "bg-green-100 text-green-700"
                            : "border border-slate-300"
                        }`}
                      >
                        {requirement.met ? "✓" : ""}
                      </span>

                      <span>{requirement.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {newPassword.length > 0 &&
                currentPassword === newPassword && (
                  <p className="text-sm text-red-600">
                    Your new password must be different from your
                    current password.
                  </p>
                )}

              <PasswordInput
                id="confirm-password"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={(value) => {
                  setConfirmPassword(value);
                  setPasswordFeedback(null);
                }}
                autoComplete="new-password"
                disabled={changingPassword}
              />

              {confirmPassword.length > 0 && (
                <p
                  className={`text-sm ${
                    passwordsMatch
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {passwordsMatch
                    ? "✓ Passwords match."
                    : "Passwords do not match."}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  disabled={
                    changingPassword ||
                    (!currentPassword &&
                      !newPassword &&
                      !confirmPassword)
                  }
                  onClick={() => {
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setPasswordFeedback(null);
                  }}
                  className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Clear
                </button>

                <button
                  type="submit"
                  disabled={!canChangePassword}
                  className={buttonClass}
                >
                  {changingPassword
                    ? "Changing Password..."
                    : "Change Password"}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">

          {/* Account information */}
          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-slate-900">
              Account Information
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Your OfficeLocker account details.
            </p>

            <div className="mt-5 divide-y divide-slate-100">

              <div className="py-4">
                <p className="text-xs font-medium text-slate-500">
                  Staff ID
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {profile.staff_id}
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-medium text-slate-500">
                  Account Role
                </p>

                <p className="mt-1 text-sm font-semibold capitalize text-slate-900">
                  {profile.role}
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-medium text-slate-500">
                  Account Status
                </p>

                <p
                  className={`mt-1 text-sm font-semibold ${
                    profile.is_active
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {profile.is_active ? "Active" : "Inactive"}
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-medium text-slate-500">
                  Registration Date
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatDate(profile.created_at)}
                </p>
              </div>
            </div>
          </section>

          {/* Security notice */}
          <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
            <h3 className="font-semibold text-blue-900">
              Account Security
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-blue-800">
              Keep your login credentials confidential and never
              share your password with other staff members.
            </p>

            <p className="mt-3 text-sm leading-relaxed text-blue-800">
              Contact your system administrator if you need to
              change your staff ID, account role or account status.
            </p>
          </section>

          {/* Activity notice */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h3 className="font-semibold text-slate-800">
              Activity Monitoring
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Profile updates and password changes are recorded
              in the system activity logs for accountability
              and security purposes.
            </p>
          </section>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        All dates are displayed in Malaysia Time (MYT).
      </p>
    </div>
  );
}
