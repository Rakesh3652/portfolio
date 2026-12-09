import { useStats } from "../../hooks/useStats";
import Reveal from "../Reveal";
import GitHubCard from "./GitHubCard";
import LeetCodeCard from "./LeetCodeCard";

export default function StatsSection({ profile }) {
  const { data, error, loading } = useStats();

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]" aria-hidden="true">
        <div className="h-80 animate-pulse rounded-2xl border border-line bg-card/60" />
        <div className="h-80 animate-pulse rounded-2xl border border-line bg-card/60" />
      </div>
    );
  }

  if (error) {
    return <p className="font-mono text-sm text-violet">Live stats are unavailable right now.</p>;
  }

  const githubUser = profile?.github_url?.split("/").filter(Boolean).pop();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
      <Reveal className="h-full">
        <LeetCodeCard stats={data?.leetcode} profileUrl={profile?.leetcode_url} />
      </Reveal>
      <Reveal delay={0.1} className="h-full min-w-0">
        <GitHubCard stats={data?.github} profileUrl={profile?.github_url} username={githubUser} />
      </Reveal>
    </div>
  );
}