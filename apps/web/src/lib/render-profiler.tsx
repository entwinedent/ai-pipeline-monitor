import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from "react";

declare global {
  interface Window {
    __reactCommits?: Array<{
      id: string;
      phase: "mount" | "nested-update" | "update";
      actualDuration: number;
      baseDuration: number;
      startTime: number;
    }>;
  }
}

const MAX_COMMITS = 5000;

const onRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration, startTime) => {
  const commits = (window.__reactCommits ??= []);
  commits.push({ id, phase, actualDuration, baseDuration, startTime });
  if (commits.length > MAX_COMMITS) {
    commits.splice(0, commits.length - MAX_COMMITS);
  }
};

export function RenderProfiler({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Profiler id={id} onRender={onRender}>
      {children}
    </Profiler>
  );
}
