export const testDatabaseUrl =
	process.env.TEST_DATABASE_URL ??
	"postgresql://postgres:password@localhost:5432/drillbox_test";
