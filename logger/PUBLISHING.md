# Publishing Telemetry Log

The Java library and web application have separate version numbers. This procedure stages `io.github.manu2w2:telemetry-log:1.0.0` from the [standalone repository](https://github.com/manu2w2/ftc-telemetry-lab). The website and forks cannot run the release job.

## Maintainer setup

Use a verified [Central namespace](https://central.sonatype.org/register/namespace/). Protect main and restrict the GitHub environment `maven-central` to the main branch. Store these four **environment secrets** only in the standalone repository.

| Secret | Value |
|---|---|
| `CENTRAL_USERNAME` | Username from a Sonatype Portal user token |
| `CENTRAL_PASSWORD` | Password from the same token |
| `MAVEN_SIGNING_KEY` | Passphrase-protected ASCII-armored private signing key |
| `MAVEN_SIGNING_PASSPHRASE_B64` | Base64 of the exact passphrase bytes without an added newline |

Use **Avatar → View User Tokens** in [Central Portal](https://central.sonatype.com/usertoken) to rotate tokens before expiration. Update both secrets together. Base64 is only an encoding. Keep private material out of source, logs, artifacts and issue reports. Keep an encrypted offline backup of the signing key and its revocation certificate.

The expected public key fingerprint is `6386AE713C56C882023F845C8F30762BB19EF92C`. Before rotation, distribute the new public key through a [supported keyserver](https://central.sonatype.org/publish/requirements/gpg/), verify retrieval, and update the fingerprint in `central.py` through a reviewed PR.

## Prepare locally

From the repository root, with JDK 21, Node 24 and Python 3.10 or later, run:

```sh
npm run logger
python3 logger/central.py prepare
```

This builds an unsigned local Maven repository in `logger/build/maven`. It contains the Java 8 binary, POM, sources and Javadoc. CI checks these files without publisher credentials. The POM describes the published artifact. The build itself uses the existing Node and JDK tools.

For a release, save the reviewed GitHub release JAR as `logger/build/released.jar`, then run:

```sh
python3 logger/central.py prepare --binary logger/build/released.jar
npm run logger -- --test-release
python3 logger/central.py sign
```

Signing requires GnuPG with the expected private key and an unlocked agent or a securely supplied `MAVEN_SIGNING_PASSPHRASE`. The signer checks the release SHA-256 and verifies all four detached signatures. The resulting `logger/build/telemetry-log-1.0.0-central.zip` contains only the four artifacts, signatures and checksums in Maven layout. Never submit the web distribution ZIP.

## Stage and release

1. Review the merged source and successful CI run. Confirm the release JAR matches the reviewed SHA-256. Check [Deployments](https://central.sonatype.com/publishing/deployments) for an existing submission before retrying.
2. Open [Stage Telemetry Log on Maven Central](https://github.com/manu2w2/ftc-telemetry-lab/actions/workflows/central.yml) on main. With upload disabled, the job only builds, tests and signs. Enable upload to submit a `USER_MANAGED` deployment and wait for `VALIDATED`. The workflow never automatically releases a version.
3. Review the deployment in Central Portal. A timeout or network error may leave a valid deployment. Inspect it before uploading again. For a failed validation, read the errors and fix the cause.
4. Once approved, click **Publish** on the validated deployment. [Published versions are immutable](https://central.sonatype.org/publish/requirements/immutability/). Wait for `PUBLISHED`, then verify a clean Gradle project can resolve the dependency from `mavenCentral()` alone and check the downloaded JAR’s SHA-256.
5. For a new library version, update the POM, build and workflow version references, guide and packaging instructions. Publish the matching versioned JAR on GitHub, review its digest and update `RELEASE_SHA256` before staging. Do not reuse a version.

See the [Central requirements](https://central.sonatype.org/publish/requirements/) and [publisher API](https://central.sonatype.org/publish/publish-portal-api/).
