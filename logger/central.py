"""Prepare and sign a Central Portal bundle. Run from the repository root."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from xml.etree import ElementTree
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path("logger")
BUILD = ROOT / "build"
POM = ROOT / "pom.xml"
VERSION = ElementTree.parse(POM).findtext("{*}version")
NAME = f"telemetry-log-{VERSION}"
REPO = BUILD / "maven"
DEST = REPO / "io/github/manu2w2/telemetry-log" / VERSION
PACKAGE = "io/github/manu2w2/telemetry"
FILES = [DEST / (NAME + ext) for ext in (".jar", ".pom", "-sources.jar", "-javadoc.jar")]
BUNDLE = BUILD / (NAME + "-central.zip")
FINGERPRINT = "6386AE713C56C882023F845C8F30762BB19EF92C"
RELEASE_SHA256 = "c36b3dce5c5a980d4a0fd526e7ca4be6faadde93c384c86b1917dd2b0285bead"


def run(*args, **options):
    subprocess.run([a.as_posix() if isinstance(a, Path) else a for a in args], check=True, **options)


def prepare(binary):
    pom = ElementTree.parse(POM)
    for field, expected in (("groupId", "io.github.manu2w2"), ("artifactId", "telemetry-log")):
        if pom.findtext("{*}" + field) != expected:
            raise ValueError("Unexpected Maven coordinates")
    DEST.mkdir(parents=True, exist_ok=True)
    jar, metadata, sources, docs = FILES
    if binary.name == "released.jar" and hashlib.sha256(binary.read_bytes()).hexdigest() != RELEASE_SHA256:
        raise ValueError("Release checksum mismatch")
    shutil.copyfile(binary, jar)
    shutil.copyfile(POM, metadata)
    with ZipFile(jar) as archive:
        bytecode = archive.read(PACKAGE + "/TelemetryLog.class")
        if bytecode[:8] != bytes.fromhex("cafebabe00000034"):
            raise ValueError("Expected Java 8 bytecode")
    with ZipFile(sources, "w", ZIP_DEFLATED) as archive:
        archive.write(ROOT / "TelemetryLog.java", PACKAGE + "/TelemetryLog.java")
        archive.write("LICENSE")
    with tempfile.TemporaryDirectory(dir=BUILD) as temp:
        run("javadoc", "-quiet", "-Werror", "-notimestamp", "--release", "8",
            "-encoding", "UTF-8", "-d", temp, ROOT / "TelemetryLog.java")
        with ZipFile(docs, "w", ZIP_DEFLATED) as archive:
            for path in sorted(Path(temp).rglob("*")):
                if path.is_file():
                    archive.write(path, path.relative_to(temp))
            archive.write("LICENSE")
    with ZipFile(docs) as archive:
        archive.getinfo(PACKAGE + "/TelemetryLog.html")
    print("Prepared", DEST)


def sign():
    if hashlib.sha256(FILES[0].read_bytes()).hexdigest() != RELEASE_SHA256:
        raise ValueError("Binary does not match the reviewed GitHub release")
    password = os.environ.pop("MAVEN_SIGNING_PASSPHRASE", "").encode()
    members = []
    for artifact in FILES:
        signature = Path(str(artifact) + ".asc")
        args = ["gpg", "--batch", "--yes", "--armor", "--local-user", FINGERPRINT]
        if password:
            args.extend(["--pinentry-mode", "loopback", "--passphrase-fd", "0"])
        run(*args, "--detach-sign", "--output", signature, artifact, input=password)
        run("gpg", "--batch", "--verify", signature, artifact)
        members.extend([artifact, signature])
        # Central requires MD5 and SHA-1 for repository compatibility.
        for algorithm in ("md5", "sha1", "sha256", "sha512"):
            digest = hashlib.new(algorithm, artifact.read_bytes(), usedforsecurity=False)
            checksum = Path(str(artifact) + "." + algorithm)
            checksum.write_text(digest.hexdigest(), encoding="ascii")
            members.append(checksum)
    with ZipFile(BUNDLE, "w", ZIP_DEFLATED) as archive:
        for item in members:
            archive.write(item, item.relative_to(REPO))
    with ZipFile(BUNDLE) as archive:
        if archive.testzip() or len(archive.namelist()) != 24:
            raise ValueError("Invalid bundle")
    print("Verified", BUNDLE)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["prepare", "sign"])
    parser.add_argument("--binary", type=Path, default=BUILD / (NAME + ".jar"))
    args = parser.parse_args()
    if args.action == "prepare":
        prepare(args.binary)
    else:
        sign()
