import { useState } from "react";
import { sendPasswordResetEmail, signOut } from "firebase/auth";
import { auth } from "@/firebase";
import { toast } from "sonner";
import { KeyRound, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brand, ThemeButton } from "@/components/Workspace";
import FadeContent from "@/components/react-bits/FadeContent";

export default function AccountHome({ user, theme, toggleTheme, accessError }) {
  const [sending, setSending] = useState(false);
  async function reset() {
    setSending(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Password reset email sent. Check your inbox.");
    } catch {
      toast.error("Unable to send the email. Please try again.");
    } finally {
      setSending(false);
    }
  }
  async function logout() {
    try {
      await signOut(auth);
    } catch {
      toast.error("Unable to sign out. Please try again.");
    }
  }
  return (
    <div className="user-workspace">
      <header className="user-header">
        <Brand />
        <div>
          <ThemeButton theme={theme} toggleTheme={toggleTheme} />
          <Button
            variant="outline"
            size="icon"
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut size={17} />
          </Button>
        </div>
      </header>
      <main className="user-content">
        <span className="eyebrow">YOUR TEACOLLECT ACCOUNT</span>
        <h1>Welcome, {user.displayName || "grower"}.</h1>
        <p>
          A little clarity for your day. Manage your account and workspace
          access here.
        </p>
        <FadeContent trigger="mount" duration={0.5}>
          {accessError && (
            <p role="alert" className="error-banner">
              Unable to check account access. Please check your connection or
              contact your administrator.
            </p>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck size={18} />
                Workspace access
              </CardTitle>
              <CardDescription>
                You’re signed in. Your account has not been linked to a supplier
                or staff workspace.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">Account active</Badge>
              <p className="form-hint mt-4">
                Ask your factory administrator to link your account using this
                UID: <strong>{user.uid}</strong>. You can then view the
                workspace assigned to you.
              </p>
            </CardContent>
          </Card>
          <div className="user-grid">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound size={18} />
                  Your profile
                </CardTitle>
                <CardDescription>Your sign-in details.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="account-detail">
                  <span>Email</span>
                  <strong>{user.email || "Not provided"}</strong>
                </div>
                <div className="account-detail">
                  <span>Email status</span>
                  <Badge variant="outline">
                    {user.emailVerified ? "Verified" : "Not verified"}
                  </Badge>
                </div>
                <div className="account-detail">
                  <span>Account type</span>
                  <strong>Member</strong>
                </div>
              </CardContent>
            </Card>
            <Card className="user-security">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound size={18} />
                  Account security
                </CardTitle>
                <CardDescription>
                  Keep your sign-in details up to date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>
                  Need a new password? We’ll send a secure reset link to your
                  account email.
                </p>
                <Button
                  variant="outline"
                  onClick={reset}
                  disabled={sending || !user.email}
                >
                  {sending
                    ? "Sending reset link…"
                    : "Send password reset email"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </FadeContent>
        <footer className="workspace-footer">
          <span>TeaCollect · From leaf to ledger.</span>
        </footer>
      </main>
    </div>
  );
}
