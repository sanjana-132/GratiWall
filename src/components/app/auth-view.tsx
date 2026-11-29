"use client";

import { useState } from "react";
import { ArrowLeft, GraduationCap, Briefcase, Wrench, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAppStore, type AppUser } from "@/lib/store";
import { api, apiErrorMessage, setStoredToken } from "@/lib/api";
import {
  PROGRAM_OPTIONS,
  YEAR_OPTIONS,
  SECTION_OPTIONS,
  STAFF_DEPARTMENT_OPTIONS,
  ROLES,
  type Role,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

// The three roles a normal user can self-register as. (Admins are provisioned separately.)
type RegisterRole = "student" | "faculty" | "staff";

// Pickable role cards on the registration form.
const ROLE_OPTIONS: { value: RegisterRole; label: string; icon: React.ElementType; desc: string }[] = [
  { value: "student", label: "Student", icon: GraduationCap, desc: "Currently enrolled at Woxsen" },
  { value: "faculty", label: "Faculty", icon: Briefcase, desc: "Teaching at a Woxsen school" },
  { value: "staff", label: "Staff", icon: Wrench, desc: "Working in a campus department" },
];

// After sign-in, admins land on the moderation queue; everyone else lands on the public wall.
function defaultViewForRole(role: Role): "wall" | "admin-moderation" {
  return role === ROLES.ADMIN ? "admin-moderation" : "wall";
}

// Auth page: a tabbed card with a Sign-in form and a Create-account form. Shown when the store's `view` is "auth".
export function AuthView() {
  const store = useAppStore();
  const { toast } = useToast();
  // The currently selected auth tab (login or register), set by the Nav buttons so the right tab is open when the user lands here.
  const initialTab = store.authInitialTab;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-10 sm:py-14">
      <button
        onClick={() => store.setView("landing")}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 min-h-11"
      >
        <ArrowLeft className="size-4" />
        Back to home
      </button>

      <Tabs defaultValue={initialTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-11">
          <TabsTrigger value="login" className="text-sm">Sign in</TabsTrigger>
          <TabsTrigger value="register" className="text-sm">Create account</TabsTrigger>
        </TabsList>
        <TabsContent value="login">
          <LoginForm />
        </TabsContent>
        <TabsContent value="register">
          <RegisterForm />
        </TabsContent>
      </Tabs>
    </div>
  );

  // The Sign-in form: email + password, submits to /api/auth/login.
  function LoginForm() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    // True while the sign-in request is in flight (shows a spinner and disables the button).
    const [submitting, setSubmitting] = useState(false);
    // Server-side error message to display above the submit button.
    const [error, setError] = useState<string | null>(null);

    // Submit the sign-in form: POST to /api/auth/login, store the JWT fallback, set the user, and route to their default view.
    const submit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setSubmitting(true);
      try {
        const res = await api.post<{ user: AppUser; token?: string }>("/api/auth/login", {
          email: email.trim().toLowerCase(),
          password,
        });
        const user = res.data.user;
        // Persist the JWT in localStorage as a fallback to the httpOnly cookie
        // (needed inside sandboxed preview iframes where cookies aren't sent).
        if (res.data.token) setStoredToken(res.data.token);
        store.setUser(user);
        store.setView(defaultViewForRole(user.role));
        toast({
          title: "Welcome back!",
          description: `Signed in as ${user.fullName}.`,
        });
      } catch (err) {
        const msg = apiErrorMessage(err, "Could not sign in.");
        setError(msg);
        toast({ title: "Sign in failed", description: msg, variant: "destructive" });
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Sign in to GratiWall</CardTitle>
          <CardDescription>
            Use your Woxsen university email and password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@woxsen.edu.in"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="h-11 bg-amber-500 text-white hover:bg-amber-600 mt-2"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // The Create-account form: name, email, password, role picker, and role-specific fields (student / faculty / staff).
  function RegisterForm() {
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    // Currently selected role; empty until the user clicks one of the role cards.
    const [role, setRole] = useState<RegisterRole | "">("");
    // Student-only fields.
    const [studentId, setStudentId] = useState("");
    const [program, setProgram] = useState("");
    const [yearOfStudy, setYearOfStudy] = useState("");
    const [section, setSection] = useState("");
    // Faculty-only department (free text since schools vary).
    const [facultyDepartment, setFacultyDepartment] = useState("");
    // Staff-only department (chosen from a fixed list).
    const [staffDepartment, setStaffDepartment] = useState("");
    // Shared faculty/staff: job title and optional ID.
    const [designation, setDesignation] = useState("");
    const [facultyStaffId, setFacultyStaffId] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Submit the registration form: validate per-role fields, POST to /api/auth/register, then sign the user in.
    const submit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      if (!role) {
        setError("Please pick a role.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }

      // Build the request body. Always include the basics, then add role-specific fields below.
      const body: Record<string, unknown> = {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
      };

      // Add student-only fields and bail out if any required ones are missing.
      if (role === "student") {
        if (!studentId.trim()) return setError("Student ID is required.");
        if (!program) return setError("Please pick a program.");
        if (!yearOfStudy) return setError("Please pick your year of study.");
        if (!section) return setError("Please pick your section.");
        Object.assign(body, { studentId: studentId.trim(), program, yearOfStudy, section });
      } else if (role === "faculty") {
        // Faculty: free-text department + designation, optional ID.
        if (!facultyDepartment.trim()) return setError("Department/School is required.");
        if (!designation.trim()) return setError("Designation is required.");
        Object.assign(body, {
          department: facultyDepartment.trim(),
          designation: designation.trim(),
          facultyStaffId: facultyStaffId.trim() || undefined,
        });
      } else if (role === "staff") {
        // Staff: department chosen from a fixed list, plus designation and optional ID.
        if (!staffDepartment) return setError("Please pick a department/unit.");
        if (!designation.trim()) return setError("Designation is required.");
        Object.assign(body, {
          department: staffDepartment,
          designation: designation.trim(),
          facultyStaffId: facultyStaffId.trim() || undefined,
        });
      }

      setSubmitting(true);
      try {
        const res = await api.post<{ user: AppUser; token?: string }>("/api/auth/register", body);
        const user = res.data.user;
        if (res.data.token) setStoredToken(res.data.token);
        store.setUser(user);
        store.setView(defaultViewForRole(user.role));
        toast({
          title: "Welcome to GratiWall!",
          description: `Account created for ${user.fullName}.`,
        });
      } catch (err) {
        const msg = apiErrorMessage(err, "Could not create your account.");
        setError(msg);
        toast({ title: "Registration failed", description: msg, variant: "destructive" });
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>
            Only <span className="font-medium">@woxsen.edu.in</span> emails can register. Admin accounts are provisioned separately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reg-name">Full name</Label>
              <Input
                id="reg-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ananya Sharma"
                className="h-11"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-email">Email</Label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@woxsen.edu.in"
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-password">Password</Label>
                <Input
                  id="reg-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="h-11"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>I am a…</Label>
              <div className="grid sm:grid-cols-3 gap-3">
                {ROLE_OPTIONS.map((r) => {
                  const active = role === r.value;
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setRole(r.value)}
                      className={cn(
                        "text-left rounded-lg border p-4 transition-all min-h-11",
                        active
                          ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10 ring-2 ring-amber-500/30"
                          : "border-input bg-background hover:bg-accent",
                      )}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <div
                          className={cn(
                            "size-8 rounded-full flex items-center justify-center",
                            active
                              ? "bg-amber-500 text-white"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
                          )}
                        >
                          <Icon className="size-4" />
                        </div>
                        <span className="font-medium">{r.label}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{r.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Role-specific fields */}
            {role === "student" && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="student-id">Student ID</Label>
                  <Input
                    id="student-id"
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="WU-2023-BTECH-014"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Program</Label>
                  <Select value={program} onValueChange={setProgram}>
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
                  <Select value={yearOfStudy} onValueChange={setYearOfStudy}>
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
                  <Select value={section} onValueChange={setSection}>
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

            {role === "faculty" && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="fac-dept">School / Department</Label>
                  <Input
                    id="fac-dept"
                    required
                    value={facultyDepartment}
                    onChange={(e) => setFacultyDepartment(e.target.value)}
                    placeholder="School of Technology, B.Tech"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="fac-desig">Designation</Label>
                  <Input
                    id="fac-desig"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Professor"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="fac-id">Faculty ID (optional)</Label>
                  <Input
                    id="fac-id"
                    value={facultyStaffId}
                    onChange={(e) => setFacultyStaffId(e.target.value)}
                    placeholder="FAC-BTECH-002"
                    className="h-11"
                  />
                </div>
              </div>
            )}

            {role === "staff" && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t">
                <div className="flex flex-col gap-1.5">
                  <Label>Department / Unit</Label>
                  <Select value={staffDepartment} onValueChange={setStaffDepartment}>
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
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="staff-desig">Designation</Label>
                  <Input
                    id="staff-desig"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Coordinator"
                    className="h-11"
                  />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="staff-id">Staff ID (optional)</Label>
                  <Input
                    id="staff-id"
                    value={facultyStaffId}
                    onChange={(e) => setFacultyStaffId(e.target.value)}
                    placeholder="STF-021"
                    className="h-11"
                  />
                </div>
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="h-11 bg-amber-500 text-white hover:bg-amber-600 mt-1"
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {submitting ? "Creating account…" : "Create account"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }
}
