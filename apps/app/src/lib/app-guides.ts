/** How a coach follows a client's training or food logging in each app. None of these offer an open API. */
export const APP_GUIDES: Record<string, { how: string; steps: string[] }> = {
  hevy: {
    how: "Follow the client in Hevy to see every logged workout.",
    steps: ["Ask the client to make their Hevy profile visible to followers.", "Search for their username in Hevy and follow them.", "Their workouts appear in your Hevy feed after each session."],
  },
  strong: {
    how: "Strong has no sharing feed, so clients export or screenshot workouts.",
    steps: ["Ask the client to share a workout from Strong's history (Share > Image or Text).", "Or export everything from Settings > Export data as a CSV and send it before check-ins."],
  },
  runna: {
    how: "Runna syncs runs to Strava and Garmin, so follow the client there.",
    steps: ["Ask the client to connect Runna to Strava in Runna's settings.", "Follow them on Strava to see each run with pace and heart rate."],
  },
  garmin: {
    how: "Connect with the client in Garmin Connect.",
    steps: ["Send a connection request to the client in Garmin Connect.", "Ask them to share activities with connections in their privacy settings."],
  },
  strava: {
    how: "Follow the client on Strava.",
    steps: ["Follow the client on Strava and ask them to approve you if their profile is private.", "Check their activities before each check-in."],
  },
  trainingpeaks: {
    how: "Coach the client inside TrainingPeaks.",
    steps: ["Invite the client to your TrainingPeaks coach account.", "Their completed workouts and metrics show in your calendar there."],
  },
  myfitnesspal: {
    how: "Become friends with the client and they can share their diary.",
    steps: ["Ask the client to set their diary sharing to Friends in MyFitnessPal's privacy settings.", "Add them as a friend to see daily calories and macros."],
  },
  macro: {
    how: "MacroFactor has no sharing, so ask for screenshots or exports.",
    steps: ["Ask the client to screenshot their weekly nutrition summary before check-ins.", "Or export data from Settings > Data management and send the file."],
  },
  usemacro: {
    how: "A direct connection to Macro is coming soon. Until then, ask for a quick summary.",
    steps: ["Ask the client to screenshot their daily totals in Macro before check-ins."],
  },
  cronometer: {
    how: "Use Cronometer's professional sharing.",
    steps: ["Ask the client to add you under Settings > Profile > Professional (it needs your Cronometer email).", "Their diary and nutrient summaries appear in your account."],
  },
}
