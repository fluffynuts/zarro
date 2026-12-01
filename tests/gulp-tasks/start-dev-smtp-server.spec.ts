import "expect-even-more-jest";
import * as path from "path";
import { Sandbox } from "filesystem-sandbox";

describe(`start-dev-smtp-server`, () => {
  const
    gulp = requireModule<Gulp>("gulp"),
    variables = [ "BUILD_TOOLS_FOLDER", "DEV_SMTP_BIND_IP", "DEV_SMTP_INTERFACE_BIND_IP" ],
    saved = {} as Record<string, string | undefined>;

  beforeAll(() => {
    require(path.resolve("gulp-tasks/start-dev-smtp-server"));
  });
  beforeEach(() => {
    variables.forEach(v => saved[v] = process.env[v]);
  });
  afterEach(async () => {
    variables.forEach(v => {
      if (saved[v] === undefined) {
        delete process.env[v];
      } else {
        process.env[v] = saved[v];
      }
    });
    await Sandbox.destroyAll();
  });

  async function errorWhenStartedWith(variable: string, value: string): Promise<Error> {
    const sandbox = await Sandbox.create();
    await sandbox.writeFile(`tools/mailpit/${ process.platform === "win32" ? "mailpit.exe" : "mailpit" }`, "");
    process.env.BUILD_TOOLS_FOLDER = sandbox.fullPathFor("tools");
    process.env[variable] = value;
    try {
      await (gulp as any).task("start-dev-smtp-server")();
    } catch (e) {
      return e as Error;
    }
    throw new Error("expected the task to fail");
  }

  it.each([
    [ "DEV_SMTP_BIND_IP" ],
    [ "DEV_SMTP_INTERFACE_BIND_IP" ]
  ])(`should say which variable holds an IP which isn't one: %s`, async (variable: string) => {
    // Arrange
    // Act
    const error = await errorWhenStartedWith(variable, "banana");
    // Assert
    expect(error.message)
      .toEqual(
        `${ variable } is 'banana', which is not a valid IP address: ` +
        `use an IPv4 address like 127.0.0.1, or [::] for all interfaces`
      );
  });
});
