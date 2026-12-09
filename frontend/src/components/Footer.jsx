export default function Footer({ profile }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted md:flex-row">
        <p>
          © {year} {profile?.full_name ?? "Rakesh Prajapati"}
        </p>
        {profile && (
          <ul className="flex gap-6 font-mono text-xs uppercase tracking-widest">
            <li><a href={profile.github_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">GitHub</a></li>
            <li><a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">LinkedIn</a></li>
            <li><a href={profile.leetcode_url} target="_blank" rel="noopener noreferrer" className="hover:text-cyan">LeetCode</a></li>
          </ul>
        )}
      </div>
    </footer>
  );
}