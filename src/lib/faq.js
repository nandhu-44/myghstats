// The questions on /faq. The answers are HTML, used both on the page and in what search engines read.
import { REPO } from "./site.js";

export const FAQ = [
  { q: "Is My GH Stats free?", a: `Yes, with no ads and nothing to buy. It's also <a href="${REPO}">open source</a> under the MIT license.` },
  { q: "Can I see who unfollowed me on GitHub?", a: `Yes. Take a snapshot now, and another one later: My GH Stats compares them and lists who left in between. GitHub keeps no record of unfollows, so changes before your first snapshot can't be shown. <a href="/guides/who-unfollowed-you">How it works</a>.` },
  { q: "Does My GH Stats check my followers automatically?", a: "No. It only reads your follower lists when you press <strong>Take a snapshot</strong>. Nothing runs in the background for you, and signing in doesn't read your lists either." },
  { q: "Do I need to sign in?", a: `Not for a quick look: type any username on the home page to see their counts and a few accounts from each list. Sign in with GitHub for full lists, snapshots, unfollowers and your Wrapped. You can also try the <a href="/demo">demo</a> first.` },
  { q: "Will people know I'm using it?", a: "No. My GH Stats reads public follower lists. Nothing changes on your account unless you pick people to unfollow or follow back, and GitHub doesn't tell anyone you unfollow." },
  { q: "Can using it get my GitHub account flagged?", a: `GitHub bans automated and bulk following. My GH Stats never follows or unfollows anyone on its own: you pick each account, changes go out one at a time, and there are hourly and daily caps. <a href="/guides/unfollow-safely">What GitHub allows</a>.` },
  { q: "Why does it ask to manage followers?", a: "Only so you can unfollow or follow back from the dashboard. That permission is used when you pick accounts and confirm, never otherwise. It asks for no access to your repositories or email." },
  { q: "What's in my GitHub Wrapped?", a: `Your contributions for the year, your longest streak, busiest day and month, top languages and repositories, and a title that sums up your year. Private work is counted but never named. <a href="/guides/github-wrapped">More about Wrapped</a>.` },
  { q: "Can I see someone else's Wrapped?", a: "Yes, once you're signed in: type their username on the Wrapped page. It only uses their public activity, and nothing about them is saved." },
  { q: "Can I see who viewed my GitHub profile?", a: "No. GitHub doesn't share who views a profile with anyone. Be wary of any tool that says it can." },
  { q: "How do I delete my data?", a: "Open your dashboard and press <strong>Delete my data</strong>. It erases your lists and history and revokes My GH Stats' access on GitHub in one go." },
];
