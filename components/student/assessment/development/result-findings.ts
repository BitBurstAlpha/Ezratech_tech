import { assessmentCapabilities, demonstratedStrengths, developmentAreas, type AssessmentDevelopment } from "./development-data";

export const levelLabels = {
  independent: "Independent", guidance: "Guided", not_evidenced: "Focus area", review_others: "Can review",
};

export function assessmentFindings(assessment: AssessmentDevelopment) {
  const independent = (key: keyof AssessmentDevelopment["levels"]) =>
    ["independent", "review_others"].includes(assessment.levels[key]);
  const answers = assessment.initialAnswers;
  // Older demo scenarios carry the original simulated narrative without individual answers.
  const data = independent("dataHandling") && (!answers || answers.data === 1);
  const analysis = independent("analyticalThinking") && (!answers || answers.analysis === 0);
  const strengths = demonstratedStrengths.filter(item => {
    if (item.name === "Data Handling") return data;
    if (item.name === "Analytical Thinking") return analysis;
    return data && analysis;
  });
  const areas = developmentAreas.filter(item => !independent(item.key)).map(item => ({
    ...item,
    gap: !answers && assessment.levels[item.key] === assessmentCapabilities.find(c => c.key === item.key)?.suggested
      ? item.why
      : assessment.levels[item.key] === "not_evidenced"
        ? "The current assessment has yet to record evidence for this capability."
        : "Your current level calls for guidance when working on these skills.",
  }));
  return { strengths, areas };
}
