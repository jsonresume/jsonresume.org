/**
 * Get recommendations based on validation results
 */
export function getRecommendations(validationResult) {
  const recs = [];

  if (validationResult.score < 60) {
    recs.push(
      '⚠️ Critical: Your resume has significant ATS compatibility issues. Focus on the errors below.'
    );
  }

  validationResult.checks.forEach((check) => {
    if (!check.passed) {
      recs.push(
        `📋 ${check.name}: ${check.score}/${check.maxScore} - Review and fix issues in this category`
      );
    }
  });

  const errors = validationResult.issues.filter((i) => i.severity === 'error');
  const errorCount = errors.length;
  if (errorCount > 0) {
    // Name them: the count alone left people looking for what to fix.
    recs.push(
      `🚨 ${errorCount} critical error(s) found - these will likely prevent ATS parsing: ${errors
        .map((e) => e.message)
        .join('; ')}`
    );
  }

  // Not alongside a critical error: a page with no contact details scored
  // 90 and was told both "will likely prevent ATS parsing" and "Great!".
  if (validationResult.score >= 80 && errorCount === 0) {
    recs.push(
      '✅ Great! Your resume is highly ATS-compatible. Minor improvements possible.'
    );
  }

  return recs;
}
