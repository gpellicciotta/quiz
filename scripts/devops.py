#!/usr/bin/env python3
"""Run the checks, the tests, the releases, and the quiz server through support-python's DevopsCli.

Install the tools first with scripts/bootstrap-dev-environment.py, as docs/devops.md describes.

Usage:
  python scripts/devops.py lint | format | test [--slow] | check
  python scripts/devops.py serve QUIZ [--port PORT] [--new-game]
  python scripts/devops.py import-bank BANK [--source PATH] [--dry-run]
  python scripts/devops.py generate BANK [--name NAME] [--tags TAGS] [--templates IDS] [--length N]
      [--language CODE] [--seed N] [--points N] [--force] [--dry-run] [--format text|json] [--quizzes PATH]
  python scripts/devops.py release [--dry-run] [--skip-checks] [--yes]
  python scripts/devops.py help [--verbose] | version
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
VENV_DIR = REPO_ROOT / ".venv"
# Each importable bank, with its import script and the sibling checkout of its source project.
IMPORT_SCRIPTS = {
    "belgian-traffic-rules": ("import-traffic-rules.js", "verkeersregels-quiz"),
    "countries": ("import-countries.js", "country-study-help"),
}
GENERATE_SCRIPT = "generate-quiz.js"
WORLD_MAP_SCRIPT = "build-world-map.js"
VENV_PYTHON = VENV_DIR / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")

if __name__ == "__main__" and VENV_PYTHON.is_file() and Path(sys.prefix).resolve() != VENV_DIR.resolve():
    sys.exit(subprocess.run([str(VENV_PYTHON), str(Path(__file__).resolve()), *sys.argv[1:]], check=False).returncode)

from support_python.devops import DevopsCli, NodeProject, resolve_executable  # noqa: E402


class QuizProject(NodeProject):
    """Run the documentation, script, and JavaScript checks of the quiz server, which has no build step."""

    def lint(self) -> bool:
        """Check Markdown offline, the Python scripts, and the JavaScript sources."""
        return (
            self.markdown("check")
            and self.run_command([sys.executable, "-m", "ruff", "check", "scripts"])
            and self.run_command([sys.executable, "-m", "ruff", "format", "--check", "scripts"])
            and super().lint()
        )

    def format(self) -> bool:
        """Repair Markdown, Python, and JavaScript formatting."""
        return (
            self.markdown("fix")
            and self.run_command([sys.executable, "-m", "ruff", "check", "--fix", "scripts"])
            and self.run_command([sys.executable, "-m", "ruff", "format", "scripts"])
            and super().format()
        )

    def markdown(self, action: str) -> bool:
        """Run the shared Markdown tool without external link requests."""
        return self.run_command([resolve_executable("lint-markdown") or "lint-markdown", action, "--offline"])

    def build(self) -> bool:
        """Report that the server runs from src/ as it is, with no build step."""
        self.logger.info("No build step: the server runs from src/.")
        return True


def build_cli(root: Path = REPO_ROOT) -> DevopsCli:
    """Create the shared CLI with the quiz server action."""
    project = QuizProject(root)
    cli = DevopsCli(project, description="Run the checks, tests, releases, and the server of the quiz project.")

    def serve(args, logger) -> int:
        """Serve one quiz until the user types q."""
        project.logger = logger
        options = ["--port", str(args.port)] + (["--new-game"] if args.new_game else [])
        return 0 if project._npm("start", "--", args.quiz, *options) else 1

    def import_bank(args, logger) -> int:
        """Import a question bank from its source project, replacing its folder in data/."""
        project.logger = logger
        script_name, source_project = IMPORT_SCRIPTS[args.bank]
        source = Path(args.source) if args.source else root.parent / source_project
        options = ["--source", str(source.resolve())] + (["--dry-run"] if args.dry_run else [])
        script = root / "scripts" / script_name
        return project.runner([resolve_executable("node") or "node", str(script), *options], project.root, logger)

    def build_world_map(args, logger) -> int:
        """Build the shapes of all countries from Natural Earth data, for the maps of the countries bank."""
        project.logger = logger
        options = ["--source", str(Path(args.source).resolve())] if args.source else []
        options += ["--dry-run"] * args.dry_run
        script = root / "scripts" / WORLD_MAP_SCRIPT
        return project.runner([resolve_executable("node") or "node", str(script), *options], project.root, logger)

    def generate(args, logger) -> int:
        """Draw a quiz from a question bank; the script prints its own results, so its output passes through as is."""
        options = [
            item
            for flag, value in (
                ("--name", args.name),
                ("--tags", args.tags),
                ("--templates", args.templates),
                ("--length", args.length),
                ("--language", args.language),
                ("--seed", args.seed),
                ("--points", args.points),
                ("--format", args.format),
                ("--quizzes", args.quizzes),
            )
            if value is not None
            for item in (flag, value)
        ]
        options += ["--force"] * args.force + ["--dry-run"] * args.dry_run
        node = resolve_executable("node") or "node"
        return subprocess.run(
            [node, str(root / "scripts" / GENERATE_SCRIPT), args.bank, *options], cwd=root, check=False
        ).returncode

    cli.add_action(
        "build-world-map",
        "build the country shapes for the maps from Natural Earth data",
        build_world_map,
        configure_parser=lambda parser: (
            parser.add_argument("--source", help="a folder with the three layers (default: download them into work/)"),
            parser.add_argument("--dry-run", action="store_true", help="report the layers and write nothing"),
        ),
    )
    cli.add_action(
        "generate",
        "draw a quiz file and its media from a question bank",
        generate,
        configure_parser=lambda parser: (
            parser.add_argument("bank", help="the question bank to draw from, a name from quiz banks list"),
            parser.add_argument("--name", help="the quiz name (default: the bank name)"),
            parser.add_argument(
                "--tags", help="comma-separated tags; a question qualifies with any of them (default: all)"
            ),
            parser.add_argument(
                "--templates", help="comma-separated templates; only their questions qualify (default: the whole pool)"
            ),
            parser.add_argument("--length", help='the number of questions, or "all" (default: 20)'),
            parser.add_argument("--language", help="the language of the questions (default: the bank language)"),
            parser.add_argument("--seed", help="a whole number that repeats a draw (default: random, and printed)"),
            parser.add_argument("--points", help="the points of each question (default: 1)"),
            parser.add_argument("--force", action="store_true", help="replace an existing quiz and its media folder"),
            parser.add_argument("--dry-run", action="store_true", help="report the draw and write nothing"),
            parser.add_argument("--format", choices=["text", "json"], help="the output format (default: text)"),
            parser.add_argument("--quizzes", help="the quizzes folder (default: quizzes)"),
        ),
    )
    cli.add_action(
        "import-bank",
        "import a question bank from its source project",
        import_bank,
        configure_parser=lambda parser: (
            parser.add_argument("bank", choices=sorted(IMPORT_SCRIPTS), help="the bank to import"),
            parser.add_argument(
                "--source",
                help="the source project checkout (default: ../verkeersregels-quiz or ../country-study-help)",
            ),
            parser.add_argument("--dry-run", action="store_true", help="report the planned files and write nothing"),
        ),
    )
    cli.add_action(
        "serve",
        "serve one quiz on the home network",
        serve,
        configure_parser=lambda parser: (
            parser.add_argument("quiz", help="a quiz name from the quizzes directory, or a path to a markdown file"),
            parser.add_argument("--port", type=int, default=2512),
            parser.add_argument("--new-game", action="store_true"),
        ),
    )
    return cli


if __name__ == "__main__":
    sys.exit(build_cli().run())
