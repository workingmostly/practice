/** Every topic on the help centre's front page, and the articles in it, in order. `icon`: Lucide paths. */
export const TOPICS = [
  { name: "Getting started", about: "Set up your practice and find your way around", icon: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    articles: ["set-up-your-practice", "find-your-way-around", "add-to-your-phone", "signing-in"] },
  { name: "Switch to Practice", about: "Move your clients over from another app", icon: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    articles: ["switch-to-practice", "import-clients", "switch-from-truecoach", "switch-from-trainerize", "switch-from-everfit", "switch-from-my-pt-hub", "switch-from-pt-distinction", "switch-from-hevy-coach", "switch-from-coachrx", "switch-from-kahunas", "switch-from-a-spreadsheet", "switch-from-another-app", "move-your-plans", "move-your-payments"] },
  { name: "Clients", about: "Profiles, statuses and the links you send", icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    articles: ["add-clients", "client-profiles", "client-links", "archive-or-delete"] },
  { name: "Training", about: "Build plans, share them and see the results", icon: '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
    articles: ["build-a-training-plan", "give-a-client-their-plan", "the-workout-player", "use-strong"] },
  { name: "Nutrition", about: "Targets, food diaries and supplements", icon: '<path d="M7 21h10"/><path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"/><path d="M11.38 12a2.4 2.4 0 0 1-.4-4.77 2.4 2.4 0 0 1 3.2-2.77 2.4 2.4 0 0 1 3.47-.63 2.4 2.4 0 0 1 3.37 3.37 2.4 2.4 0 0 1-1.1 3.7 2.51 2.51 0 0 1 .03 1.1"/><path d="m13 12 4-4"/><path d="M10.9 7.25A3.99 3.99 0 0 0 4 10c0 .73.2 1.41.54 2"/>',
    articles: ["nutrition-plans", "the-food-diary", "supplements"] },
  { name: "Calendar and check-ins", about: "Bookings, Google Calendar and video calls", icon: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    articles: ["book-a-session", "google-calendar", "video-calls", "check-ins"] },
  { name: "Profile and enquiries", about: "Your page, your form and new clients", icon: '<path d="M13 19a4 4 0 0 0-8 0"/><path d="M16 10h2"/><path d="M16 14h2"/><circle cx="9" cy="12" r="3"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
    articles: ["your-profile", "enquiries", "qualifications", "your-own-domain"] },
  { name: "Getting paid", about: "Card payments, bank transfers and reminders", icon: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
    articles: ["set-up-payments", "request-a-payment", "client-subscriptions", "track-payments"] },
  { name: "Content and waivers", about: "Share videos and guides, and get waivers signed", icon: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
    articles: ["share-content", "set-up-a-waiver", "review-a-waiver"] },
  { name: "Your account", about: "Pro, notifications, AI and your data", icon: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    articles: ["free-and-pro", "notifications", "ai-assistants", "export-or-delete", "get-help"] },
]
export const POPULAR = ["switch-to-practice", "import-clients", "add-clients", "build-a-training-plan", "request-a-payment", "free-and-pro"]
