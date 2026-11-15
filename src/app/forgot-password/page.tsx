import { Suspense } from "react";
import AuthForm from "@/components/auth-form";

export default function ForgotPasswordPage() {
  return <Suspense fallback={<div className="min-h-screen bg-[#F6F7F4]" />}><AuthForm mode="forgot" /></Suspense>;
}
