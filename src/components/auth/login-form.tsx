"use client";

import { useState, useEffect } from "react";
import { endGoogleSession } from "@/lib/auth-logout";
import { GoogleButton } from "./google-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck, Key } from "lucide-react";
import { migrateLegacyLocalStorage, db, getCurrentUserId } from "@/lib/db";

const loginSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters." }),
  rememberMe: z.boolean().default(true),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const [localMode, setLocalMode] = useState(false);
  useEffect(() => setLocalMode(['localhost','127.0.0.1'].includes(location.hostname)), []);
  const router = useRouter();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: typeof window !== "undefined" ? localStorage.getItem("userEmail") || "" : "",
      password: "",
      rememberMe: true,
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    try {
      await endGoogleSession();
      // Simulate network authentication
      await new Promise((resolve) => setTimeout(resolve, 600));

      if (typeof window !== "undefined") {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("userEmail", data.email);
        const existingName = localStorage.getItem("userName");
        if (!existingName) {
          const derivedName = data.email.split("@")[0];
          localStorage.setItem("userName", derivedName.charAt(0).toUpperCase() + derivedName.slice(1));
        }

        // Initialize local profile in IndexedDB
        const userId = getCurrentUserId();
        const profile = await db.usersLocalProfile.get(userId);
        if (!profile) {
          await db.usersLocalProfile.put({
            userId,
            email: data.email,
            displayName: localStorage.getItem("userName") || data.email.split("@")[0],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }

        // Automatically run background data migration
        await migrateLegacyLocalStorage();
      }

      toast({
        title: "Welcome back!",
        description: "Opening your Study AI+ dashboard...",
      });

      router.push("/dashboard");
    } catch (e: any) {
      toast({
        title: "Login Error",
        description: e.message || "Failed to sign in. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!localMode) return <div className="w-full max-w-md mx-auto space-y-6"><h2 className="text-3xl font-bold text-primary">Welcome to Study AI+</h2><p className="text-sm text-muted-foreground">Sign in or create your account securely with Google.</p><GoogleButton /></div>;
  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-extrabold font-headline text-foreground tracking-tight">
          Welcome back
        </h2>
        <p className="text-sm text-muted-foreground">
          Enter your credentials to access your intelligent learning workspace.
        </p>
      </div>

      <GoogleButton />
      <p className="text-xs text-muted-foreground">Or continue with the local prototype below. This does not create a Google account or a server session.</p>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-semibold">Email Address</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="student@university.edu"
                    autoComplete="email"
                    disabled={isLoading}
                    className="h-11 bg-background"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel className="text-sm font-semibold">Password</FormLabel>
                  <button
                    type="button"
                    onClick={() =>
                      toast({
                        title: "Reset Password",
                        description: "Local prototype: you can enter any password with 6+ characters.",
                      })
                    }
                    className="text-xs font-medium text-secondary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <FormControl>
                  <div className="relative flex items-center">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      disabled={isLoading}
                      className="pr-10 h-11 bg-background"
                      {...field}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="rememberMe"
            render={({ field }) => (
              <FormItem className="flex items-center space-x-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isLoading}
                  />
                </FormControl>
                <FormLabel className="text-xs font-normal text-muted-foreground cursor-pointer">
                  Remember this device
                </FormLabel>
              </FormItem>
            )}
          />

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md text-base"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                Sign In <ArrowRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </form>
      </Form>

      <div className="text-center pt-2">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account yet?{" "}
          <Link href="/signup" className="font-semibold text-primary hover:underline">
            Create account free
          </Link>
        </p>
      </div>

      <div className="p-3.5 rounded-xl bg-muted/50 border border-border/80 flex items-center gap-2.5 text-xs text-muted-foreground">
        <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
        <span>Your data is stored locally in IndexedDB with user account isolation.</span>
      </div>
    </div>
  );
}
