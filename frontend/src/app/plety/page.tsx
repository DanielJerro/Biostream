"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

function FadeInUp({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-1000 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-10 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function PletyLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-label="Plety Logo"
    >
      <rect
        x="3.5"
        y="3.5"
        width="25"
        height="25"
        rx="7"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M11 21V11H16.5C18.7 11 20.5 12.6 20.5 14.75C20.5 16.9 18.7 18.5 16.5 18.5H11"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21" cy="21" r="1.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

const BRAND_LOGOS = [
  {
    name: "Springfield",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path
          d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M12 12L20 7.5M12 12V21M12 12L4 7.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    name: "Orbitc",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.75" />
        <ellipse
          cx="12"
          cy="12"
          rx="10.5"
          ry="4"
          transform="rotate(-28 12 12)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    ),
  },
  {
    name: "Cloud",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path
          d="M7.5 18H17C19.2 18 21 16.2 21 14C21 11.9 19.4 10.2 17.3 10C16.7 6.9 14 4.5 10.8 4.5C7.2 4.5 4.3 7.3 4.1 10.8C2.9 11.5 2 12.8 2 14.3C2 16.3 3.7 18 5.8 18H7.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    name: "Amster",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <path
          d="M4 18L9.5 6L14.5 14L17.5 9.5L20 18H4Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    name: "Nexus",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="16.75" cy="16.75" r="3.25" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    ),
  },
];

const BIOMEDICAL_MODULES = [
  {
    title: "EEG & 10-20 Neuronavigation",
    badge: "EEG · 250 Hz · 8-Ch 10-20",
    image: "/images/eeg-cap-digitizer.jpg",
    href: "/eeg",
    description:
      "Electrode digitization and multichannel scalp EEG acquisition with Welch PSD, Delta/Theta/Alpha/Beta/Gamma band power, and TMS event alignment.",
    params: ["Fp1–O2 10-20", "0.5–45 Hz Bandpass", "50/60 Hz Notch"],
  },
  {
    title: "Eye Tracking & Pupillometry",
    badge: "EYE · 120 Hz · Gaze & Pupil",
    image: "/images/eye-tracking-hud.jpg",
    href: "/eye-tracking",
    description:
      "Real-time optical gaze tracking with I-VT fixation, saccade, and blink classification, bilateral pupil diameter (mm), and 2D gaze density heatmaps.",
    params: ["Gaze (X, Y)", "Pupil L/R (mm)", "I-VT Scanpath"],
  },
  {
    title: "Wearable Body Sensors & sEMG",
    badge: "sEMG · 1000 Hz · Exosuit",
    image: "/images/wearable-body-sensors.jpg",
    href: "/emg",
    description:
      "Lower-limb wearable sensor & surface EMG streaming capturing rectified activation bursts, moving RMS envelopes, iEMG, and median frequency (MDF).",
    params: ["Moving RMS", "Activation %", "MDF / MNF Hz"],
  },
  {
    title: "3D Full-Body Muscular Anatomy",
    badge: "ANATOMY · 15 Regions · WebGL",
    image: "/images/human-anatomy-muscular.jpg",
    href: "/body-3d",
    description:
      "Articulated anatomical model with selectable Head, Neck, Shoulder, Spine, Pelvis, Hip, Knee, and Ankle regions plus static posture alignment lines.",
    params: ["15 Body Regions", "Skeleton / Muscle", "Standing Sway"],
  },
  {
    title: "Dynamic Gait & Skeletal Layers",
    badge: "GAIT · 60 Hz · 8 Phases",
    image: "/images/gait-muscle-skeleton.jpg",
    href: "/gait/walking",
    description:
      "Synchronized musculoskeletal running & walking kinematics computing 8-phase gait segmentation, cadence, stride length, joint ROM, and Force Plate GRF.",
    params: ["8 Gait Phases", "Joint ROM (deg)", "Force Plate Fz"],
  },
];

const FAQ_ITEMS = [
  {
    q: "Is my data safe and encrypted across Plety and BIOSTREAM?",
    a: "Yes. All API requests use signed bearer authentication with role-based access control, pseudonymized subject identifiers, and non-destructive SHA-256 verified HDF5 storage.",
  },
  {
    q: "How does API 2.0 synchronize multimodal biosignal streams?",
    a: "Our synchronization engine preserves original hardware device timestamps alongside normalized monotonic session timelines, tracking clock drift (ppm) and jitter across heterogeneous sampling rates.",
  },
  {
    q: "Can I stream real hardware alongside AI chat and transcription?",
    a: "Yes. Supported Lab Streaming Layer (LSL) outlets and g.tec amplifiers stream at low latency over WebSockets while AI assistants summarize protocols and session notes in real time.",
  },
  {
    q: "What export and clinical research report formats are supported?",
    a: "You can export raw and timestamped streams to standard EDF+ and CSV files, and generate branded PDF methodology and biomarker reports with one click.",
  },
  {
    q: "How quickly can teams deploy Plety into an existing research stack?",
    a: "Plety integrates via REST, OpenAPI, WebSockets, and Docker Compose so engineering and neuroscience teams can deploy in minutes without rebuilding pipelines.",
  },
];

export default function PletyLandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [chatInput, setChatInput] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20 selection:text-white">
      {/* 1. Sticky & Responsive Navigation Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-black/80 backdrop-blur-md border-b border-white/5" : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          {/* Logo on Left */}
          <a
            href="#about"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("about");
            }}
            className="flex items-center gap-2.5 text-white"
          >
            <PletyLogo className="w-7 h-7 text-white" />
            <span className="text-lg font-semibold tracking-tight">Plety</span>
          </a>

          {/* Center Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-8">
            {[
              { label: "About", id: "about" },
              { label: "Features", id: "features" },
              { label: "FAQ", id: "faq" },
              { label: "Contact", id: "contact" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right CTA (Desktop) */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/"
              className="bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-5 py-2.5 rounded-full border border-white/5 transition-colors"
            >
              Get started
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition"
            aria-label="Toggle navigation menu"
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
              {mobileOpen ? (
                <path
                  d="M6 6L18 18M6 18L18 6"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 7H20M4 12H20M4 17H20"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        <div
          className={`md:hidden overflow-hidden transition-all duration-300 bg-black/95 backdrop-blur-xl border-b border-white/10 ${
            mobileOpen ? "max-h-80 opacity-100" : "max-h-0 opacity-0 border-b-0"
          }`}
        >
          <div className="px-6 py-5 flex flex-col gap-4">
            {[
              { label: "About", id: "about" },
              { label: "Features", id: "features" },
              { label: "FAQ", id: "faq" },
              { label: "Contact", id: "contact" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="text-sm font-medium text-gray-300 hover:text-white"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="mt-2 text-center bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-5 py-2.5 rounded-full border border-white/5"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section
        id="about"
        className="min-h-screen flex flex-col items-center justify-center pt-32 pb-20 px-6 relative z-0 overflow-hidden"
      >
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 -z-10 object-cover min-w-full min-h-full opacity-90"
          src="https://cdn.sceneai.art/Hero%20Section%20Video/50b4f304-cdca-4e12-8735-580d225834be.mp4"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/30 via-transparent to-black" />

        <FadeInUp className="flex flex-col items-center">
          <div className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-gray-300 mb-8 backdrop-blur-sm">
            ✨ Announcing API 2.0
          </div>

          <h1 className="text-5xl md:text-7xl font-medium tracking-tight mb-6 text-center leading-[1.08]">
            The intelligence layer
            <br />
            for clear <span className="font-serif italic font-normal">decisions.</span>
          </h1>

          <p className="text-[16px] text-gray-400 max-w-2xl text-center leading-relaxed mb-10">
            Our platform integrates seamlessly into your stack to deliver real-time understanding,
            not just predictions.
          </p>

          <div className="flex flex-row items-center justify-center gap-4">
            <Link
              href="/"
              className="bg-white hover:bg-gray-200 text-black text-sm font-medium px-6 py-3 rounded-full transition-colors"
            >
              Get started
            </Link>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("features");
              }}
              className="bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-6 py-3 rounded-full border border-white/5 transition-colors"
            >
              Learn more
            </a>
          </div>
        </FadeInUp>

        {/* Marquee */}
        <div className="w-full max-w-6xl mx-auto">
          <p className="text-sm text-gray-500 font-medium mb-8 text-center mt-24">
            Trusted by industry leaders
          </p>
          <div
            className="w-full overflow-hidden"
            style={{
              maskImage:
                "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
            }}
          >
            <div className="flex w-max animate-[marquee_30s_linear_infinite]">
              {[0, 1, 2, 3].map((dup) => (
                <div key={dup} className="flex items-center">
                  {BRAND_LOGOS.map((brand) => (
                    <div
                      key={`${dup}-${brand.name}`}
                      className="flex-shrink-0 px-8 flex items-center gap-2.5 text-gray-400/80 hover:text-white transition-colors"
                    >
                      {brand.svg}
                      <span className="text-sm font-medium tracking-tight">{brand.name}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Feature 1: AI Chat */}
      <section
        id="features"
        className="grid grid-cols-1 lg:grid-cols-2 gap-16 py-24 px-6 max-w-7xl mx-auto items-center"
      >
        <FadeInUp>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-yellow-400 mb-4">
            <span>✨ AI chat</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-white mb-6 leading-tight">
            Where speed meets intelligent conversation.
          </h2>
          <p className="text-gray-400 text-base leading-relaxed mb-8">
            A conversational AI assistant that understands your questions, provides intelligent
            answers, and helps you get things done fast from casual chats to complex tasks.
          </p>
          <Link
            href="/"
            className="inline-block bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-6 py-3 rounded-full border border-white/10 transition-colors"
          >
            Get started
          </Link>
        </FadeInUp>

        <FadeInUp delay={150}>
          <div className="rounded-3xl overflow-hidden p-8 border border-white/10 relative min-h-[380px] flex items-center justify-center">
            <video
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 object-cover w-full h-full"
              src="https://cdn.sceneai.art/Hero%20Section%20Video/1bcc8fa3-37f6-4c53-8591-0347e4c7f8ac.mp4"
            />
            <div className="absolute inset-0 bg-black/20" />

            <div className="relative z-10 w-full max-w-md bg-[#1C1C1E]/90 backdrop-blur-xl border border-white/10 rounded-2xl p-4 space-y-5 shadow-2xl">
              <div className="flex flex-wrap gap-2">
                {["Create image", "Analyze EEG", "Gait summary", "Export EDF+"].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setChatInput(chip)}
                    className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200 transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-black/40 border border-white/10 p-3 text-xs text-gray-300 leading-relaxed">
                Alpha band power increased by 14.2% across O1/O2 during eyes-closed resting state,
                synchronized with 120 Hz pupillometry baseline.
              </div>

              <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask anything..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Voice input"
                  className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                >
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
                    <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M5 11C5 14.866 8.134 18 12 18C15.866 18 19 14.866 19 11M12 18V21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Audio waveform"
                  className="p-1.5 rounded-lg bg-white text-black hover:bg-gray-200 transition"
                >
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
                    <path d="M5 10V14M9 7V17M13 4V20M17 8V16M21 11V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </FadeInUp>
      </section>

      {/* 4. Feature 2: AI Transcription */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-16 py-24 px-6 max-w-7xl mx-auto items-center">
        <FadeInUp className="order-2 lg:order-1">
          <div className="rounded-3xl overflow-hidden p-8 border border-white/10 relative min-h-[380px] flex items-center justify-center">
            <video
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 object-cover w-full h-full"
              src="https://cdn.sceneai.art/Hero%20Section%20Video/736fd4a0-70ac-4f44-9633-55769ead6aca.mp4"
            />
            <div className="absolute inset-0 bg-black/20" />

            <div className="relative z-10 w-full max-w-md bg-[#1C1C1E]/90 backdrop-blur-xl border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Play audio clip"
                    className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:bg-gray-200 transition"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 ml-0.5">
                      <path d="M8 5.5V18.5L19 12L8 5.5Z" />
                    </svg>
                  </button>
                  <div>
                    <div className="text-sm font-medium text-white">11:06 AM – Chris</div>
                    <div className="text-[11px] text-gray-400">Session Audio · 00:42</div>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                  Live
                </span>
              </div>

              {/* Visual Waveform */}
              <div className="flex items-center justify-between gap-1 h-10 px-2 bg-black/40 rounded-xl border border-white/5">
                {[30, 55, 85, 45, 70, 95, 60, 40, 75, 90, 50, 35, 80, 65, 92, 48, 70, 52, 84, 38, 62, 44].map(
                  (h, idx) => (
                    <span
                      key={idx}
                      style={{ height: `${h}%` }}
                      className={`w-1 rounded-full ${idx < 12 ? "bg-emerald-400" : "bg-white/25"}`}
                    />
                  )
                )}
              </div>

              <p className="text-xs text-gray-300 leading-relaxed">
                &ldquo;Participant calibration complete across all 8 EEG channels and lower-limb sEMG
                sensors. Beginning 60-second walking gait trial with synchronized TMS pulse markers.&rdquo;
              </p>
            </div>
          </div>
        </FadeInUp>

        <FadeInUp delay={150} className="order-1 lg:order-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 mb-4">
            <span>✨ AI transcription</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-white mb-6 leading-tight">
            Turn speech into text with speed and precision.
          </h2>
          <p className="text-gray-400 text-base leading-relaxed mb-8">
            Automatically convert speech into accurate, editable text in real time. Perfect for
            meetings, interviews, voice notes, and more, powered by advanced speech recognition
            technology.
          </p>
          <Link
            href="/"
            className="inline-block bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-6 py-3 rounded-full border border-white/10 transition-colors"
          >
            Get started
          </Link>
        </FadeInUp>
      </section>

      {/* Biomedical Parameters & Sensor Intelligence (5 Uploaded Images) */}
      <section className="py-24 px-6 max-w-7xl mx-auto border-t border-white/5">
        <FadeInUp className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-gray-300 mb-4">
            Multimodal Physiological &amp; Biomechanical Stack
          </div>
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight text-white mb-4">
            Every human signal, mapped to <span className="font-serif italic font-normal">precision.</span>
          </h2>
          <p className="text-gray-400 text-base">
            Explore synchronized EEG neuronavigation, optical eye tracking, wearable body sensors,
            3D muscular anatomy, and skeletal gait kinematics inside BIOSTREAM.
          </p>
        </FadeInUp>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {BIOMEDICAL_MODULES.map((mod, idx) => (
            <FadeInUp key={mod.title} delay={idx * 90}>
              <Link
                href={mod.href}
                className="group block rounded-2xl overflow-hidden bg-[#0A0A0B] border border-white/10 hover:border-white/25 transition-all h-full flex flex-col"
              >
                <div className="relative h-56 overflow-hidden bg-zinc-950">
                  <img
                    src={mod.image}
                    alt={mod.title}
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-[10px] font-mono text-gray-200">
                    {mod.badge}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-gray-200">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-gray-400 leading-relaxed">{mod.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/5">
                    {mod.params.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono text-gray-300"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            </FadeInUp>
          ))}
        </div>
      </section>

      {/* 5. FAQ Section */}
      <section id="faq" className="py-32 px-6 max-w-3xl mx-auto">
        <FadeInUp>
          <h2 className="text-center text-4xl md:text-5xl font-semibold mb-12 text-white">
            We&apos;ve got answers
          </h2>

          <div className="border border-white/10 rounded-xl bg-transparent">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              const isLast = idx === FAQ_ITEMS.length - 1;
              return (
                <div
                  key={item.q}
                  className={!isLast ? "border-b border-white/10" : ""}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 py-6 px-6 text-left"
                  >
                    <span className="text-base text-white font-medium">{item.q}</span>
                    <span
                      className={`shrink-0 text-gray-300 transition-transform duration-300 ${
                        isOpen ? "rotate-45" : "rotate-0"
                      }`}
                    >
                      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
                        <path
                          d="M12 5V19M5 12H19"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-gray-400 text-sm pb-6 px-6 leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </FadeInUp>
      </section>

      {/* 6. Footer Section */}
      <footer
        id="contact"
        className="relative z-0 pt-32 pb-10 px-6 border-t border-white/5 overflow-hidden"
      >
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 object-cover w-full h-full opacity-40 -z-10"
          src="https://cdn.sceneai.art/Hero%20Section%20Video/50b4f304-cdca-4e12-8735-580d225834be.mp4"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black via-black/60 to-black" />

        <FadeInUp className="text-center max-w-3xl mx-auto mb-32">
          <h2 className="text-4xl md:text-6xl font-medium tracking-tight mb-8 text-white">
            Ready to automate{" "}
            <span className="font-serif italic font-normal">everything?</span>
          </h2>
          <div className="flex flex-row items-center justify-center gap-4">
            <Link
              href="/"
              className="bg-white hover:bg-gray-200 text-black text-sm font-medium px-6 py-3 rounded-full transition-colors"
            >
              Get started
            </Link>
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("features");
              }}
              className="bg-[#1F1F22] hover:bg-[#2A2A2D] text-white text-sm font-medium px-6 py-3 rounded-full border border-white/5 transition-colors"
            >
              Learn more
            </a>
          </div>
        </FadeInUp>

        {/* Link Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 max-w-7xl mx-auto mb-24">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <PletyLogo className="w-7 h-7 text-white" />
              <span className="text-xl font-bold text-white">Plety</span>
            </div>
            <p className="text-sm text-gray-400">
              Speed, scale, and smarts — deployed.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-semibold text-white">Product</div>
            <ul className="space-y-2.5">
              {["About", "Pricing", "Changelog", "Contact"].map((l) => (
                <li key={l}>
                  <a
                    href={l === "About" ? "#about" : l === "Contact" ? "#contact" : "#features"}
                    className="text-sm text-gray-400 hover:text-white transition-colors"
                  >
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-semibold text-white">Legal</div>
            <ul className="space-y-2.5">
              {["Terms of service", "Privacy policy", "404"].map((l) => (
                <li key={l}>
                  <Link href="/about" className="text-sm text-gray-400 hover:text-white transition-colors">
                    {l}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-semibold text-white">Connect</div>
            <ul className="space-y-2.5">
              {["Instagram", "YouTube", "LinkedIn", "Twitter / X"].map((l) => (
                <li key={l}>
                  <a href="#contact" className="text-sm text-gray-400 hover:text-white transition-colors">
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col md:flex-row justify-center items-center gap-4 text-xs text-gray-500 border-t border-white/5 pt-8">
          <span>© 2026 Plety. All rights reserved</span>
          <span className="hidden md:inline">•</span>
          <span>
            by <span className="text-gray-300">Re-text</span>
          </span>
          <span className="hidden md:inline">•</span>
          <span>
            Made in <span className="text-gray-300">Gemini</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
