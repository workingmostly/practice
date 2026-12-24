import { Suspense } from "react"
import type { Metadata } from "next"
import { SignInForm } from "@/components/auth/sign-in-form"

export const metadata: Metadata = { title: "Sign up" }

export default function SignupPage() {
  return (
    <Suspense>
      <SignInForm signUp />
    </Suspense>
  )
}
