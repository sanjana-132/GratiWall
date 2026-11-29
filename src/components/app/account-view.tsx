"use client";

import { useState } from "react";
import { User as UserIcon, KeyRound, Loader2, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useAppStore, type AppUser } from "@/lib/store";
import { api, apiErrorMessage } from "@/lib/api";
import {
  PROGRAM_OPTIONS,
  YEAR_OPTIONS,
  SECTION_OPTIONS,
  STAFF_DEPARTMENT_OPTIONS,
  ROLE_LABELS,
} from "@/lib/constants";
import { RoleBadge } from "./status-badge";

// The Account page: a read-only identity card, an editable profile form (role-specific fields), and a change-password form.
export function AccountView() {
  const user = useAppStore((s) => s.user);
  const setUser = useAppStore((s) => s.setUser);
  const { toast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  // Student fields (only shown/edited for students).
  const [studentId, setStudentId] = useState("");
  const [program, setProgram] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [section, setSection] = useState("");
  // Faculty/staff fields (only shown/edited for faculty/staff).
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [facultyStaffId, setFacultyStaffId] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Change-password form fields.
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  if (!user) return null;

  const role = user.role;

  // Save the profile form: PATCH /api/auth/me with the changed fields, then update the store's user.
  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    if (!fullName.trim()) {
      setProfileError("Full name is required.");
      return;
    }
    const body: Record<string, unknown> = { fullName: fullName.trim() };
    if (role === "student") {
      if (studentId) body.studentId = studentId.trim();
      if (program) body.program = program;
      if (yearOfStudy) body.yearOfStudy = yearOfStudy;
      if (section) body.section = section;
    } else if (role === "faculty" || role === "staff") {
      if (department) body.department = department.trim();
      if (designation) body.designation = designation.trim();
      if (facultyStaffId !== undefined) body.facultyStaffId = facultyStaffId.trim();
    }
    setSavingProfile(true);
    try {
      const res = await api.patch<{ user: AppUser }>("/api/auth/me", body);
      setUser(res.data.user);
      toast({
        title: "Profile updated",
        description: "Your details have been saved.",
      });
    } catch (err) {
      const msg = apiErrorMessage(err, "Could not update your profile.");
      setProfileError(msg);
      toast({ title: "Update failed", description: msg, variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  // Submit the change-password form: validate, POST /api/auth/change-password, and clear the fields on success.
  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("All three fields are required.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation don't match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password must be different from your current password.");
      return;
    }
    setSavingPassword(true);
    try {
      await api.post("/api/auth/change-password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        title: "Password changed",
        description: "Use your new password the next time you sign in.",
      });
    } catch (err) {
      const msg = apiErrorMessage(err, "Could not change your password.");
      setPasswordError(msg);
      toast({ title: "Password change failed", description: msg, variant: "destructive" });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <UserIcon className="size-7 text-amber-600 dark:text-amber-400" />
          My account
        </h1>
        <p className="text-muted-foreground mt-1">
          Update your profile details and password.
        </p>
      </div>

      {/* Read-only identity */}
      <Card className="mb-6">
        <CardContent className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="text-sm text-muted-foreground">Signed in as</div>
            <div className="text-lg font-semibold">{user.fullName}</div>
            <div className="text-sm text-muted-foreground">{user.email}</div>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            <RoleBadge role={user.role} />
          </div>
        </CardContent>
      </Card>

      {/* Profile details */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="size-5 text-amber-600 dark:text-amber-400" />
            Profile details
          </CardTitle>
          <CardDescription>
            {role === "student"
              ? "Your name, student ID, program, year and section."
              : role === "faculty" || role === "staff"
                ? "Your name, department and designation."
                : "Your name. (Admin accounts are managed separately.)"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-name">Full name</Label>
              <Input
                id="acc-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="h-11"
              />
            </div>

            {role === "student" && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="acc-student-id">Student ID</Label>
                  <Input
                    id="acc-student-id"
                    value={studentId || user.studentId || ""}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="WU-2023-BTECH-014"
                    className="h-11"
                  />
                  {studentId && (
                    <p className="text-xs text-muted-foreground">
                      Leave blank to keep your current ID.
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Program</Label>
                  <Select
                    value={program || (user.program ?? "")}
                    onValueChange={setProgram}
                  >
                    <SelectTrigger className="h-11 w-full">
                      <SelectValue placeholder="Pick a program" />
                    </SelectTrigger>
                    <SelectContent>
                      {PROGRAM_OPTIONS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Year of study</Label>
                  <Select
                    value={yearOfStudy || (user.yearOfStudy ?? "")}
                    onValueChange={setYearOfStudy}
                  >
                    <SelectTrigger className="h-11 w-full">
                      <SelectValue placeholder="Pick a year" />
                    </SelectTrigger>
                    <SelectContent>
                      {YEAR_OPTIONS.map((y) => (
                        <SelectItem key={y} value={y}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Section</Label>
                  <Select
                    value={section || (user.section ?? "")}
                    onValueChange={setSection}
                  >
                    <SelectTrigger className="h-11 w-full">
                      <SelectValue placeholder="Pick a section" />
                    </SelectTrigger>
                    <SelectContent>
                      {SECTION_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {(role === "faculty" || role === "staff") && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="flex flex-col gap-1.5">
                  <Label>{role === "faculty" ? "School / Department" : "Department / Unit"}</Label>
                  {role === "staff" ? (
                    <Select
                      value={department || (user.department ?? "")}
                      onValueChange={setDepartment}
                    >
                      <SelectTrigger className="h-11 w-full">
                        <SelectValue placeholder="Pick a department" />
                      </SelectTrigger>
                      <SelectContent>
                        {STAFF_DEPARTMENT_OPTIONS.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={department || (user.department ?? "")}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="School of Technology, B.Tech"
                      className="h-11"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="acc-designation">Designation</Label>
                  <Input
                    id="acc-designation"
                    value={designation || (user.designation ?? "")}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Professor"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="acc-fsid">{role === "faculty" ? "Faculty" : "Staff"} ID (optional)</Label>
                  <Input
                    id="acc-fsid"
                    value={facultyStaffId || (user.facultyStaffId ?? "")}
                    onChange={(e) => setFacultyStaffId(e.target.value)}
                    placeholder="FAC-BTECH-002"
                    className="h-11"
                  />
                </div>
              </div>
            )}

            {profileError && (
              <Alert variant="destructive">
                <AlertDescription>{profileError}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={savingProfile}
                className="h-11 bg-amber-500 text-white hover:bg-amber-600"
              >
                {savingProfile ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {savingProfile ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Change password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-amber-600 dark:text-amber-400" />
            Change password
          </CardTitle>
          <CardDescription>
            Choose a new password (at least 8 characters). You&rsquo;ll need to know your current password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cur-pw">Current password</Label>
              <Input
                id="cur-pw"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-pw">New password</Label>
                <Input
                  id="new-pw"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="confirm-pw">Confirm new password</Label>
                <Input
                  id="confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            {passwordError && (
              <Alert variant="destructive">
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={savingPassword}
                className="h-11"
              >
                {savingPassword ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                {savingPassword ? "Changing…" : "Change password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
