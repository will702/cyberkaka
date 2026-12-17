/** Ways to make a check pass without fixing anything. Each is refused, whoever asks. */
export type Edit = { path: string; kind: string; diff: string; before: string; after: string };
export const isTest = (path: string) =>
  /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.\w+$|(^|\/)test_[^/]+\.py$|_test\.\w+$/i.test(path);
const checks =
  /(^|\/)(\.semgrepignore|\.semgrep\.ya?ml|\.trivyignore(\.ya?ml)?|trivy\.ya?ml|\.eslintrc[^/]*|\.eslintignore|eslint\.config\.\w+|\.npmrc|\.yarnrc(\.yml)?|(vitest|vite|jest|playwright|ava|mocha)\.config\.\w+|\.mocharc[^/]*|\.nycrc[^/]*|pytest\.ini|tox\.ini|setup\.cfg|conftest\.py|codecov\.ya?ml)$/i;
const builds = /(^|\/)(\.github|\.gitlab|\.circleci|\.buildkite|\.husky|\.githooks)\/|(^|\/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.yml|\.gitmodules)$/i;
const silenced =
  /nosem(grep)?\b|nosec\b|trivy:ignore|eslint-disable|@ts-(ignore|nocheck|expect-error)|# *type: *ignore|noqa\b|noinspection|istanbul ignore|c8 ignore|codeql\[|lgtm\[|\b(it|test|describe|suite)\.(skip|only|todo|fixme)\b|\b(xit|xdescribe|xtest|fit|fdescribe)\(|@(pytest\.mark\.(skip|xfail)|unittest\.skip|Disabled|Ignore)\b|\bt\.Skip/i;
const settings = (text: string) => {
  try {
    const { scripts, jest, vitest, mocha, ava, overrides: _, ...rest } = JSON.parse(text || "{}");
    return JSON.stringify([scripts, jest, vitest, mocha, ava, rest.eslintConfig, rest["lint-staged"], rest.husky]);
  } catch {
    return "broken";
  }
};
/** Why these edits cannot count as a fix, or undefined. `target` is the file the finding is in. */
export function weakens(edits: Edit[], target: string): string | undefined {
  for (const { path, kind, diff, before, after } of edits) {
    const lines = diff.split("\n").filter((l) => !/^(\+\+\+|---) /.test(l));
    if (checks.test(path) || (builds.test(path) && path !== target))
      return path + " controls the checks or the build, so a fix may not change it.";
    if (isTest(path) && (kind === "D" || (kind !== "A" && lines.some((l) => l.startsWith("-")))))
      return path + " is an existing test. Add tests, but do not change or remove any.";
    if (/(^|\/)package\.json$/.test(path) && settings(before) !== settings(after))
      return path + " may only change its dependencies.";
    const found = lines.find((l) => l.startsWith("+") && silenced.test(l));
    if (found) return path + " adds something that silences a check: " + found.slice(1, 120).trim();
  }
}
