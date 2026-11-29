"use client";

import { useEffect, useState } from "react";
import { Sparkles, Heart, Shield, MessageSquareHeart, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { api, apiErrorMessage } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { CATEGORY_LABELS, type Category } from "@/lib/constants";
import { recipientLabel } from "@/lib/serializers";
import { formatDate } from "@/lib/format";
import type { AppreciationLike } from "./appreciation-card";

// Shape of the public wall API response (a list of approved appreciations + total count).
interface WallResponse {
  appreciations: AppreciationLike[];
  total: number;
}

// The three feature highlight cards shown in the landing-page section below the hero.
const FEATURES = [
  {
    icon: MessageSquareHeart,
    title: "Appreciate Anyone",
    desc: "Send a thoughtful note to faculty, peers, or staff who made a difference.",
  },
  {
    icon: Shield,
    title: "Safe & Moderated",
    desc: "Every message is reviewed by admins before going live on the wall.",
  },
  {
    icon: Heart,
    title: "Anonymous Option",
    desc: "Prefer to stay quiet? Send anonymously — your identity stays hidden.",
  },
];

// The logged-out landing page: hero section with sign-up CTA, a live preview of recent wall appreciations, feature highlights, and a bottom call-to-action.
export function LandingView() {
  const setView = useAppStore((s) => s.setView);
  const setAuthInitialTab = useAppStore((s) => s.setAuthInitialTab);
  // The 3 most recent approved appreciations, shown as a live preview on the right of the hero.
  const [preview, setPreview] = useState<AppreciationLike[] | null>(null);
  // Error message if the live preview couldn't be loaded.
  const [previewError, setPreviewError] = useState<string | null>(null);

  // On mount, fetch the latest approved appreciations for the hero preview.
  useEffect(() => {
    let cancelled = false;
    api
      .get<WallResponse>("/api/appreciations/wall")
      .then((r) => {
        if (!cancelled) setPreview(r.data.appreciations.slice(0, 3));
      })
      .catch((e) => {
        if (!cancelled) setPreviewError(apiErrorMessage(e, "Could not load the wall preview."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Open the auth page with either the "login" or "register" tab pre-selected.
  const goToAuth = (tab: "login" | "register") => {
    setAuthInitialTab(tab);
    setView("auth");
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-10 sm:py-16">
      {/* Hero */}
      <section className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div className="flex flex-col gap-6">
          <Badge
            variant="outline"
            className="w-fit bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
          >
            <Sparkles className="size-3.5" />
            Woxsen University
          </Badge>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
            GratiWall
            <span className="block text-amber-600 dark:text-amber-400 mt-2 text-2xl sm:text-3xl lg:text-4xl font-semibold">
              Campus Appreciation & Recognition
            </span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl">
            A warm, moderated space for the Woxsen community to celebrate the
            people who make campus life better — faculty, peers, and staff.
            Share gratitude, see it on the wall, and feel the appreciation
            ripple outward.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Button
              size="lg"
              className="h-12 px-6 bg-amber-500 text-white hover:bg-amber-600 text-base"
              onClick={() => goToAuth("login")}
            >
              Sign in
              <ArrowRight className="size-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-12 px-6 text-base"
              onClick={() => goToAuth("register")}
            >
              Create account
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Use your <span className="font-medium text-foreground">@woxsen.edu.in</span> university email to sign up.
          </p>
        </div>

        {/* Right column: live preview or feature stack */}
        <div className="flex flex-col gap-4">
          {preview && preview.length > 0 ? (
            <div className="space-y-4">
              <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Sparkles className="size-4 text-amber-500" />
                Live from the wall
              </div>
              {preview.map((item) => (
                <Card key={item.id} className="relative overflow-hidden py-0">
                  <div className="absolute top-0 left-0 h-full w-1.5 bg-amber-400" aria-hidden />
                  <div className="px-5 py-4 pl-6">
                    <Badge
                      variant="outline"
                      className="mb-2 bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
                    >
                      {CATEGORY_LABELS[item.category as Category] ?? item.category}
                    </Badge>
                    <p className="text-foreground leading-relaxed line-clamp-3">
                      &ldquo;{item.message}&rdquo;
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <span className="text-muted-foreground">To </span>
                        <span className="font-medium truncate">{item.recipient.fullName}</span>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-muted-foreground">From </span>
                      <span className="font-medium">
                        {item.sender ? item.sender.fullName : "Anonymous"}
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : previewError ? (
            <Card className="p-6 text-sm text-muted-foreground">
              The public wall preview will appear here once the first appreciation is approved.
            </Card>
          ) : (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-xl border bg-muted/30 animate-pulse"
                  aria-hidden
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Feature highlights */}
      <section className="mt-16 sm:mt-24">
        <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6">
              <div className="size-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4 dark:bg-amber-500/15 dark:text-amber-300">
                <f.icon className="size-5" />
              </div>
              <h3 className="font-semibold text-lg mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mt-16 sm:mt-24">
        <Card className="p-8 sm:p-10 bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200 dark:from-amber-500/10 dark:to-orange-500/10 dark:border-amber-500/20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold mb-2">
                Ready to share some gratitude?
              </h2>
              <p className="text-muted-foreground">
                Join the Woxsen community in celebrating each other.
              </p>
            </div>
            <Button
              size="lg"
              className="h-12 px-6 bg-amber-500 text-white hover:bg-amber-600 text-base shrink-0"
              onClick={() => goToAuth("register")}
            >
              Create your account
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </Card>
      </section>
    </div>
  );
}
