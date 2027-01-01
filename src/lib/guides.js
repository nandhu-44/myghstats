// The guides, in the order they're listed. Each has a page of the same name in src/pages/guides. `short` is for
// browser tabs and search results, when the title is too long for them.
export const updated = (guide) => guide.updated || "2027-01-01";
export const GUIDES = [
  { slug: "who-unfollowed-you", title: "How to see who unfollowed you on GitHub", about: "GitHub doesn't tell you when someone leaves. Here's how to find out, without giving anyone your password." },
  { slug: "not-following-back", title: "How to see who doesn't follow you back on GitHub", short: "Who doesn't follow you back on GitHub", about: "Compare your followers with the people you follow, in one click." },
  { slug: "github-wrapped", title: "How to get your GitHub Wrapped", about: "Your year on GitHub as a story: contributions, streaks, languages and the repositories you worked on most." },
  { slug: "unfollow-safely", title: "How to clean up who you follow on GitHub without breaking its rules", short: "Unfollow on GitHub without breaking its rules", about: "What GitHub allows, what gets accounts flagged, and how to tidy up safely." },
];
