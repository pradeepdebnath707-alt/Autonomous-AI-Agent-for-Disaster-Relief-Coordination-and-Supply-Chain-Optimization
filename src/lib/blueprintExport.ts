import { MERMAID_ARCHITECTURE, MICROSERVICES } from '../data/architecture';
import { CODE_BLUEPRINTS } from '../data/codeBlueprints';
import { AGENT_CONTRACTS, FAILURE_MODES, ROADMAP_MILESTONES, SLO_METRICS } from '../data/roadmap';
import { SCHEMA_ARTIFACTS } from '../data/schemas';

export function buildBlueprintMarkdown(): string {
  const sections: string[] = [
    '# Aegis Relief — Autonomous Disaster Relief Multi-Agent Architecture',
    '',
    'Polyglot microservice blueprint for fault-tolerant, offline-resilient humanitarian coordination and supply chain optimization.',
    '',
    '## 1. System Architecture (Mermaid)',
    '```mermaid',
    MERMAID_ARCHITECTURE,
    '```',
    '',
    '## 2. Polyglot Microservice Topology',
    '| Service | Agent Role | Language | Framework | Protocol | Storage | SLO |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...MICROSERVICES.map(
      (s) =>
        `| ${s.name} | ${s.agentRole} | ${s.language} | ${s.framework} | ${s.protocol} | ${s.storage} | ${s.slo} |`
    ),
    '',
    '## 3. Core Data Models & Schemas',
    ...SCHEMA_ARTIFACTS.flatMap((a) => [
      `### ${a.label} (\`${a.filename}\`)`,
      a.summary,
      '```' + a.language,
      a.code,
      '```',
      '',
    ]),
    '## 4. Agent Prompt Contracts & JSON I/O',
    ...AGENT_CONTRACTS.flatMap((c) => [
      `### ${c.name} (${c.serviceTech})`,
      c.purpose,
      `**Escalation Rule:** ${c.escalationRule}`,
      '```text',
      c.systemPrompt,
      '```',
      '**Sample Input**',
      '```json',
      c.inputJson,
      '```',
      '**Sample Output**',
      '```json',
      c.outputJson,
      '```',
      '',
    ]),
    '## 5. Reference Implementation Blueprints',
    ...CODE_BLUEPRINTS.flatMap((b) => [
      `### ${b.title} — ${b.languageLabel} (${b.framework})`,
      `File: \`${b.filename}\``,
      b.description,
      '```' + b.syntax,
      b.code,
      '```',
      '',
    ]),
    '## 6. Twelve-Week Implementation Roadmap',
    '| Weeks | Phase | Owner | Stack | Exit Criteria |',
    '| --- | --- | --- | --- | --- |',
    ...ROADMAP_MILESTONES.map(
      (m) => `| ${m.weeks} | ${m.phase} | ${m.owner} | ${m.stackFocus} | ${m.exitCriteria} |`
    ),
    '',
    '## 7. Failure Modes & Evaluation Metrics',
    '| Metric | Target | Measurement | Guardrail |',
    '| --- | --- | --- | --- |',
    ...SLO_METRICS.map((m) => `| ${m.metric} | ${m.target} | ${m.measurement} | ${m.guardrail} |`),
    '',
    '| Scenario | Impact | Detection | Mitigation | Owner |',
    '| --- | --- | --- | --- | --- |',
    ...FAILURE_MODES.map(
      (f) => `| ${f.scenario} | ${f.impact} | ${f.detection} | ${f.mitigation} | ${f.ownerService} |`
    ),
  ];

  return sections.join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
