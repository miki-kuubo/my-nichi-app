// Goals and preset habits. Edit freely: this is the "menu" new users pick from,
// and the Habit glossary in the Help tab.
// `kanji` is the character printed on the goal tile and inside the stamp.
// `ink` is a muted traditional Japanese colour used for that goal's stamps.
// Each habit has a name and a one-line `why`, plus optional extras:
//   target   – taps per day (default 1 = one stamp), e.g. 8 glasses of water
//   when     – "am" (朝, morning) or "pm" (夜, evening); leave out for any time
//   reminder – a suggested nudge, filled in when the habit is added
window.GOALS = [
  {
    id: "health", name: "Healthy", kanji: "健", reading: "ken · health",
    ink: "#3a8a5c", inkName: "若竹 wakatake · young bamboo",
    blurb: "Feel good from the inside out",
    habits: [
      { name: "Drink 8 glasses of water", target: 8, why: "Even mild dehydration makes you tired and foggy." },
      { name: "Eat a fruit or veggie", why: "One easy win that adds up to a better diet." },
      { name: "Sleep before midnight", when: "pm", why: "A steady bedtime is the base for almost everything else." },
      { name: "No sugary drinks", why: "Cuts a surprising amount of sugar without changing meals." },
      { name: "Take vitamins", when: "am", why: "Easiest to remember when it's tied to breakfast." },
      { name: "Floss", when: "pm", why: "Two minutes now saves a lot of dentist time later." },
    ],
  },
  {
    id: "fitness", name: "Fitness", kanji: "体", reading: "tai · body",
    ink: "#6f7d1f", inkName: "鶯 uguisu · warbler olive",
    blurb: "Move that body around",
    habits: [
      { name: "Walk 8,000 steps", why: "Plain walking does more for health than most workouts people skip." },
      { name: "Work out for 20 min", why: "Short enough to actually happen on a busy day." },
      { name: "Stretch for 5 min", why: "Undoes some of the damage from sitting all day." },
      { name: "Take the stairs", why: "Free exercise hiding in your normal routine." },
      { name: "10 push-ups", why: "Tiny on purpose. Starting is the hard part." },
      { name: "Go for a run", why: "Good for your heart, and even better for your mood." },
    ],
  },
  {
    id: "learning", name: "Learning", kanji: "学", reading: "gaku · study",
    ink: "#2f4b8c", inkName: "藍 ai · indigo",
    blurb: "Feed the brain something good",
    habits: [
      { name: "Read 10 pages", why: "About a book a month without trying." },
      { name: "Practice a language", why: "A little every day beats a long session once a week." },
      { name: "Watch a tutorial", why: "Learn one practical thing you can use today." },
      { name: "Write down one thing I learned", when: "pm", why: "Writing it down is what makes it stick." },
      { name: "Listen to a podcast", why: "Turns commutes and chores into learning time." },
      { name: "Code for 30 min", why: "Skills grow from regular practice, not marathons." },
    ],
  },
  {
    id: "financial", name: "Financial", kanji: "金", reading: "kane · money",
    ink: "#c48f12", inkName: "山吹 yamabuki · golden yellow",
    blurb: "Be nice to future-you's wallet",
    habits: [
      { name: "Track today's spending", when: "pm", why: "You can't fix what you don't notice." },
      { name: "No impulse buys", why: "Wait a day. Most of the urge goes away." },
      { name: "Bring lunch from home", why: "One of the quickest ways to save real money." },
      { name: "Put something into savings", why: "The amount matters less than the habit." },
      { name: "Check my budget", why: "A quick look keeps small leaks from becoming big ones." },
      { name: "Read about money", why: "Small bits of knowledge compound like interest." },
    ],
  },
  {
    id: "mind", name: "Mindfulness", kanji: "心", reading: "kokoro · heart",
    ink: "#6c3f8f", inkName: "紫 murasaki · purple",
    blurb: "Calm, quiet, a little kinder",
    habits: [
      { name: "Meditate 5 min", why: "Practice for noticing thoughts without being run by them." },
      { name: "Write in a journal", when: "pm", why: "Gets the day out of your head and onto paper." },
      { name: "3 things I'm grateful for", when: "pm", why: "Trains your attention toward what's going well." },
      { name: "No phone the first hour", when: "am", why: "Start the day on your terms, not your notifications'." },
      { name: "One minute of slow breathing", why: "The fastest way to calm a racing mind." },
      { name: "Spend time outside", why: "Daylight and fresh air help mood and sleep." },
    ],
  },
  {
    id: "productivity", name: "Productivity", kanji: "進", reading: "susumu · progress",
    ink: "#74482a", inkName: "焦茶 kogecha · roasted brown",
    blurb: "Get it done, then rest",
    habits: [
      { name: "Take a computer break", target: 2, reminder: { type: "interval", every: 4, from: "10:00", to: "14:00" }, why: "One break in the morning, one in the afternoon. Your eyes and back will thank you." },
      { name: "Plan tomorrow tonight", when: "pm", why: "You wake up already knowing what matters." },
      { name: "Make the bed", when: "am", why: "A small finished task to start the day." },
      { name: "Inbox zero", why: "Clear the pile so it stops nagging at you." },
      { name: "One deep-work block", why: "Most real progress happens in focused stretches." },
      { name: "Tidy up for 10 min", why: "A tidy space is easier to think in." },
      { name: "Up on the first alarm", when: "am", why: "Snoozing makes waking up harder, not easier." },
    ],
  },
  {
    id: "social", name: "Social", kanji: "友", reading: "tomo · friend",
    ink: "#a84d8c", inkName: "紅梅 kōbai · plum blossom",
    blurb: "Keep your people close",
    habits: [
      { name: "Text a friend", why: "Friendships fade quietly. A text keeps them alive." },
      { name: "Call family", why: "Hearing a voice beats a hundred likes." },
      { name: "Give a compliment", why: "Costs nothing, and makes two people's day." },
      { name: "Do a small kindness", why: "Being kind feels good for the giver too." },
    ],
  },
  {
    id: "creative", name: "Creativity", kanji: "創", reading: "sō · create",
    ink: "#1f8290", inkName: "浅葱 asagi · teal",
    blurb: "Make odd, lovely things",
    habits: [
      { name: "Doodle or sketch", why: "No talent needed. Just let the pen wander." },
      { name: "Practice an instrument", why: "Little and often is how hands learn." },
      { name: "Write 100 words", why: "Small enough to do every day, and it adds up to a lot." },
      { name: "Take a photo I like", why: "Teaches you to notice nice things around you." },
    ],
  },
];

window.CHEERS = [
  "Stamped.",
  "Ink's still wet.",
  "One more for the card.",
  "Good. Same again tomorrow.",
  "That's the stuff.",
  "Future you approves.",
  "Very nice. Very consistent.",
  "Habit: formed-ish.",
  "Quietly excellent.",
  "Omu approves.",
  "Boop. Stamped.",
];

window.ALL_DONE = [
  "満点 · Full card. Go do nothing for a bit.",
  "満点 · Every box stamped. Show-off.",
  "満点 · Perfect day. Frame it.",
];
