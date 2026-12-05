# Release and browser checks

The complete enquiry suite runs on every PR and master push. Browser checks run
against the staged candidate at the production hostname, then against production
after a successful Pages deployment (also daily or manually).

The release manifest contains the Git commit and SHA-256 hashes of eight critical
HTML, JavaScript and CSS files. The production job checks those hashes against
both the checked-out commit and fetched files. It also verifies actual redirects
from HTTP and non-www URLs to the successful HTTPS www homepage. A stale release
fails after bounded propagation retries; deployment completion alone is not a pass.

Browser checks cover 1440px, 390px and 320px widths, the Online CA primary links,
three section shortcuts, both cross-page enquiries, reload deduplication, and the
fresh homepage enquiry scroll. Page errors, hidden navigation, overflow, missing
events, incorrect service names and click-generated leads fail the checks.

Google tag downloads and collection requests are blocked in automated browser
tests. Tests inspect the page's real dataLayer queue and never submit forms; Apps
Script endpoints are also blocked. This verifies application event semantics,
not GA4 ingestion or property key-event settings. Verify actual GA4 delivery
separately in a controlled manual browser check.

Playwright Test is pinned to 1.56.1; it pins its Playwright/core dependencies to
the same version. Optional dependencies and install scripts are disabled during
package installation; Chromium is installed explicitly using the matching CLI.
See https://playwright.dev/docs/ci-intro for the supported CI setup.
