export default {
	extends: ["@commitlint/config-conventional"],
	// Renovate and Dependabot bodies contain long links and tables.
	rules: { "body-max-line-length": [0], "footer-max-line-length": [0] },
};
