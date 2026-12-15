#!/usr/bin/env node
/**
 * PlanApe Backend Deployment Packager
 *
 * Builds safe, deterministic deployment .zip bundles (with tailored .htaccess and
 * Linux deploy.sh) for shared Linux hosting (MilesWeb mPanel / cPanel / DirectAdmin)
 * or VPS servers.
 *
 * Usage:
 *   node scripts/package-deploy.mjs                       # Interactive wizard
 *   node scripts/package-deploy.mjs --type=fresh --frontend=api --vendor=without
 *   node scripts/package-deploy.mjs --type=update --frontend=embedded --vendor=with
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FRONTEND_ROOT = path.resolve(BACKEND_ROOT, '..', 'planape.web.app');
const DEFAULT_OUT_DIR = path.join(BACKEND_ROOT, 'dist-deploy');

const EMBEDDED_PUBLIC_FILES = new Set([
  'spa.html',
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'registerSW.js',
  'firebase-messaging-sw.js',
  'favicon.svg',
]);

const EMBEDDED_PUBLIC_DIRS = new Set(['assets', 'icons']);

const STORAGE_SKELETON_DIRS = [
  'storage',
  'storage/app',
  'storage/app/private',
  'storage/app/public',
  'storage/framework',
  'storage/framework/cache',
  'storage/framework/cache/data',
  'storage/framework/sessions',
  'storage/framework/testing',
  'storage/framework/views',
  'storage/logs',
];

const ALWAYS_COPY_DIRS = [
  'app',
  'config',
  'database/factories',
  'database/migrations',
  'database/seeders',
  'resources',
  'routes',
];

const ALWAYS_COPY_FILES = [
  'artisan',
  'composer.json',
  'composer.lock',
  '.env.example',
  'bootstrap/app.php',
  'bootstrap/providers.php',
  'public/index.php',
  'public/robots.txt',
  'public/favicon.ico',
];

function printHelp() {
  console.log(`
PlanApe Backend Deployment Packager

Usage:
  node scripts/package-deploy.mjs [options]

Options:
  --type=fresh|update          Deployment type (fresh = initial install, update = safe code update)
  --frontend=api|embedded      api = API-only backend (no SPA); embedded = bundle React PWA in public/
  --vendor=with|without        with = bundle clean --no-dev vendor/; without = run composer on server
  --docroot=public|root-rewrite
                               public = subdomain DocumentRoot points to .../public (recommended)
                               root-rewrite = host serves app root directly; .htaccess rewrites to public/
  --include-prod-env           (fresh ONLY) Package .env.production as .env.deploy (never overwrites existing .env)
  --skip-fe-build              (embedded ONLY) Skip running npm run build:embedded and reuse current public/
  --reuse-local-vendor         (with-vendor ONLY) Copy local vendor/ instead of building clean --no-dev vendor/
  --out=<dir>                  Output directory for .zip (default: codebase/backend/dist-deploy)
  --name=<filename>            Custom output zip filename (default: auto-generated with timestamp)
  -y, --yes                    Skip interactive prompts (requires --type, --frontend, --vendor or uses defaults)
  -h, --help                   Show this help message

Run without arguments for an interactive prompt.
`);
}

function parseCliArgs(argv) {
  const opts = {
    type: null,
    frontend: null,
    vendor: null,
    docroot: null,
    includeProdEnv: false,
    skipFeBuild: false,
    reuseLocalVendor: false,
    outDir: DEFAULT_OUT_DIR,
    customName: null,
    yes: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '-y' || arg === '--yes') {
      opts.yes = true;
    } else if (arg === '--include-prod-env') {
      opts.includeProdEnv = true;
    } else if (arg === '--skip-fe-build') {
      opts.skipFeBuild = true;
    } else if (arg === '--reuse-local-vendor') {
      opts.reuseLocalVendor = true;
    } else if (arg.startsWith('--type=')) {
      opts.type = arg.slice('--type='.length).trim().toLowerCase();
    } else if (arg.startsWith('--frontend=')) {
      opts.frontend = arg.slice('--frontend='.length).trim().toLowerCase();
    } else if (arg.startsWith('--vendor=')) {
      opts.vendor = arg.slice('--vendor='.length).trim().toLowerCase();
    } else if (arg.startsWith('--docroot=')) {
      opts.docroot = arg.slice('--docroot='.length).trim().toLowerCase();
    } else if (arg.startsWith('--out=')) {
      opts.outDir = path.resolve(process.cwd(), arg.slice('--out='.length).trim());
    } else if (arg.startsWith('--name=')) {
      opts.customName = arg.slice('--name='.length).trim();
    } else {
      throw new Error(`Unknown argument: ${arg}. Run with --help for usage.`);
    }
  }

  return opts;
}

async function promptMissingOptions(opts) {
  const hasAnyCoreFlag = Boolean(opts.type || opts.frontend || opts.vendor || opts.docroot || opts.yes);
  if (hasAnyCoreFlag) {
    opts.type = opts.type || 'update';
    opts.frontend = opts.frontend || 'api';
    opts.vendor = opts.vendor || 'without';
    opts.docroot = opts.docroot || 'public';
    return opts;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Non-interactive terminal detected. Pass --type, --frontend, and --vendor flags (or --help).');
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\n=== PlanApe Backend Deployment Packager ===\n');

    if (!opts.type) {
      const ans = (await rl.question('1. Deployment type ([1] fresh, [2] update) [default: 2]: ')).trim().toLowerCase();
      opts.type = ans === '1' || ans === 'fresh' ? 'fresh' : 'update';
    }

    if (!opts.frontend) {
      const ans = (await rl.question('2. Frontend mode ([1] api-only / without embedded FE, [2] embedded PWA) [default: 1]: ')).trim().toLowerCase();
      opts.frontend = ans === '2' || ans === 'embedded' ? 'embedded' : 'api';
    }

    if (!opts.vendor) {
      const ans = (await rl.question('3. Composer vendor ([1] without vendor - run composer on server, [2] with clean --no-dev vendor) [default: 1]: ')).trim().toLowerCase();
      opts.vendor = ans === '2' || ans === 'with' ? 'with' : 'without';
    }

    if (!opts.docroot) {
      const ans = (await rl.question('4. Server DocumentRoot ([1] backend/public - recommended for mPanel, [2] backend root rewrite) [default: 1]: ')).trim().toLowerCase();
      opts.docroot = ans === '2' || ans === 'root-rewrite' ? 'root-rewrite' : 'public';
    }

    if (opts.type === 'fresh' && !opts.includeProdEnv && fs.existsSync(path.join(BACKEND_ROOT, '.env.production'))) {
      const ans = (await rl.question('5. Package .env.production safely as .env.deploy for fresh setup? (y/N) [default: N]: ')).trim().toLowerCase();
      opts.includeProdEnv = ans === 'y' || ans === 'yes';
    }
  } finally {
    rl.close();
  }

  return opts;
}

function validateOptions(opts) {
  if (!['fresh', 'update'].includes(opts.type)) {
    throw new Error(`Invalid --type="${opts.type}". Expected "fresh" or "update".`);
  }
  if (!['api', 'embedded'].includes(opts.frontend)) {
    throw new Error(`Invalid --frontend="${opts.frontend}". Expected "api" or "embedded".`);
  }
  if (!['with', 'without'].includes(opts.vendor)) {
    throw new Error(`Invalid --vendor="${opts.vendor}". Expected "with" or "without".`);
  }
  if (!['public', 'root-rewrite'].includes(opts.docroot)) {
    throw new Error(`Invalid --docroot="${opts.docroot}". Expected "public" or "root-rewrite".`);
  }
  if (opts.includeProdEnv && opts.type === 'update') {
    throw new Error('--include-prod-env is strictly blocked on --type=update to protect your live server .env.');
  }
  if (opts.includeProdEnv && !fs.existsSync(path.join(BACKEND_ROOT, '.env.production'))) {
    throw new Error('--include-prod-env requested, but codebase/backend/.env.production does not exist.');
  }
}

function runCommand(cmd, args, cwd, label, extraEnv = {}) {
  console.log(`==> ${label}`);
  const env = { ...process.env, ...extraEnv };
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/c', cmd, ...args], {
      cwd,
      stdio: 'inherit',
      env,
    });
    return;
  }
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env,
  });
}

function writeLf(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const normalized = content.replace(/\r\n/g, '\n');
  fs.writeFileSync(filePath, normalized, 'utf8');
}

function copyFilteredRecursive(src, dest, shouldSkip) {
  if (!fs.existsSync(src)) return;
  const stat = fs.lstatSync(src);
  if (stat.isSymbolicLink()) return;

  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (shouldSkip && shouldSkip(entry.name, path.join(src, entry.name), entry)) {
        continue;
      }
      copyFilteredRecursive(path.join(src, entry.name), path.join(dest, entry.name), shouldSkip);
    }
  } else if (stat.isFile()) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function generatePublicHtaccess(frontendMode) {
  const embeddedCacheBlock = frontendMode === 'embedded'
    ? `
# Embedded PWA cache policy: never cache Service Workers / HTML shells; long-cache hashed assets
<IfModule mod_headers.c>
    <FilesMatch "^(sw\\.js|registerSW\\.js|firebase-messaging-sw\\.js|index\\.html|spa\\.html|manifest\\.webmanifest)$">
        Header set Cache-Control "no-cache, no-store, must-revalidate"
        Header set Pragma "no-cache"
        Header set Expires "0"
    </FilesMatch>
</IfModule>

<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType text/css "access plus 1 year"
    ExpiresByType application/javascript "access plus 1 year"
    ExpiresByType image/svg+xml "access plus 1 year"
    ExpiresByType image/png "access plus 1 year"
</IfModule>
`
    : '';

  return `<IfModule mod_negotiation.c>
    Options -MultiViews -Indexes
</IfModule>

<IfModule mod_rewrite.c>
    RewriteEngine On

    # Allow Let's Encrypt / AutoSSL verification requests directly
    RewriteCond %{REQUEST_URI} ^/\\.well-known/ [NC]
    RewriteRule ^ - [L]

    # Forward Authorization header (required for Laravel Sanctum Bearer tokens)
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

    # Forward X-XSRF-Token header
    RewriteCond %{HTTP:x-xsrf-token} .
    RewriteRule .* - [E=HTTP_X_XSRF_TOKEN:%{HTTP:X-XSRF-Token}]

    # Redirect trailing slashes on GET/HEAD only (never convert POST/PUT/DELETE into GET)
    RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$ [NC]
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteCond %{REQUEST_URI} (.+)/$
    RewriteRule ^ %1 [L,R=301]

    # Route remaining non-file requests to Laravel front controller
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteRule ^ index.php [L]
</IfModule>

# Block hidden dotfiles other than .well-known
<IfModule mod_authz_core.c>
    <FilesMatch "^\\.(?!well-known)">
        Require all denied
    </FilesMatch>
</IfModule>

<IfModule mod_headers.c>
    Header always set X-Content-Type-Options "nosniff"
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
${embeddedCacheBlock}`.trimStart();
}

function generateRootHtaccess(docrootMode) {
  const commonProtection = `Options -Indexes

<IfModule mod_authz_core.c>
    <FilesMatch "^(\\.env.*|\\.git.*|artisan|composer\\.(json|lock)|deploy\\.sh|\\.deploy-meta\\.json|DEPLOY_README\\.txt|phpunit\\.xml)$">
        Require all denied
    </FilesMatch>
</IfModule>
`;

  if (docrootMode === 'public') {
    return `${commonProtection}
# Subdomain DocumentRoot points directly to /public.
# No RewriteRule is placed here to avoid interfering with /public/.htaccess.
`;
  }

  return `${commonProtection}
<IfModule mod_rewrite.c>
    RewriteEngine On

    # Allow Let's Encrypt / AutoSSL validation
    RewriteCond %{REQUEST_URI} ^/\\.well-known/ [NC]
    RewriteRule ^ - [L]

    # Block direct web access to Laravel internal directories
    RewriteRule ^(app|bootstrap|config|database|resources|routes|scripts|storage|tests|vendor)(/|$) - [F,L,NC]

    # Preserve Authorization and XSRF headers across internal rewrite
    RewriteCond %{HTTP:Authorization} .
    RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
    RewriteCond %{HTTP:x-xsrf-token} .
    RewriteRule .* - [E=HTTP_X_XSRF_TOKEN:%{HTTP:X-XSRF-Token}]

    # Forward requests to public/
    RewriteCond %{REQUEST_URI} !^/public/
    RewriteRule ^(.*)$ public/$1 [L]
</IfModule>
`;
}

function generateDeploySh(meta) {
  return `#!/usr/bin/env bash
set -euo pipefail

# PlanApe Backend Server Deployer
# Package profile: type=${meta.type} | frontend=${meta.frontend} | vendor=${meta.vendor} | docroot=${meta.docroot}

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="$SCRIPT_DIR"
PHP_BIN="\${PHP_BIN:-}"
SYNC_HTACCESS=false
RUN_SEED=true
DRY_RUN=false

for arg in "$@"; do
  case "$arg" in
    --target=*) TARGET_DIR="\${arg#--target=}" ;;
    --php=*) PHP_BIN="\${arg#--php=}" ;;
    --sync-htaccess) SYNC_HTACCESS=true ;;
    --no-seed) RUN_SEED=false ;;
    --dry-run) DRY_RUN=true ;;
    -h|--help)
      cat <<'EOF'
PlanApe Server Deploy Script

Usage:
  bash deploy.sh [options]

Options:
  --target=<dir>     Live Laravel app directory (recommended for updates: unzip into a temp dir,
                     then run: bash deploy.sh --target=/home/USER/apps/planape-backend)
  --php=<path>       Explicit PHP 8.2+ CLI binary (e.g. /usr/local/bin/ea-php83)
  --sync-htaccess    On update, merge recommended .htaccess while preserving mPanel PHP handler lines
  --no-seed          Skip php artisan db:seed --force
  --dry-run          Print detected paths and actions without modifying files
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --help)" >&2
      exit 1
      ;;
  esac
done

PKG_TYPE="${meta.type}"
PKG_FRONTEND="${meta.frontend}"
PKG_VENDOR="${meta.vendor}"
PKG_DOCROOT="${meta.docroot}"

log() { echo "[PlanApe Deploy] $*"; }
warn() { echo "[PlanApe WARN] $*" >&2; }
fail() { echo "[PlanApe ERROR] $*" >&2; exit 1; }

resolve_php() {
  if [ -n "$PHP_BIN" ]; then
    [ -x "$PHP_BIN" ] || fail "Specified PHP binary not executable: $PHP_BIN"
    echo "$PHP_BIN"
    return 0
  fi

  local candidates=(
    "$(command -v php || true)"
    "/usr/local/bin/ea-php83"
    "/usr/local/bin/ea-php82"
    "/opt/cpanel/ea-php83/root/usr/bin/php"
    "/opt/cpanel/ea-php82/root/usr/bin/php"
    "/opt/alt/php83/usr/bin/php"
    "/opt/alt/php82/usr/bin/php"
    "/usr/bin/php8.3"
    "/usr/bin/php8.2"
  )

  for cand in "\${candidates[@]}"; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then
      if "$cand" -r 'exit(version_compare(PHP_VERSION, "8.2.0", ">=") ? 0 : 1);' >/dev/null 2>&1; then
        echo "$cand"
        return 0
      fi
    fi
  done

  fail "PHP >= 8.2 CLI not found. Re-run with --php=/path/to/php83"
}

check_php_extensions() {
  local php_cmd="$1"
  local missing
  missing="$("$php_cmd" -r '
    $req = ["pdo_mysql", "sodium", "openssl", "mbstring", "curl", "fileinfo", "bcmath", "ctype", "xml", "tokenizer", "json"];
    $miss = array_filter($req, fn($ext) => !extension_loaded($ext));
    echo implode(", ", $miss);
  ')"
  if [ -n "$missing" ]; then
    fail "Missing required PHP extensions: $missing. Enable them in mPanel -> Select PHP Version."
  fi
}

sync_dir_clean() {
  local src="$1"
  local dst="$2"
  [ -d "$src" ] || return 0
  if command -v rsync >/dev/null 2>&1; then
    mkdir -p "$dst"
    rsync -a --delete "$src/" "$dst/"
  else
    rm -rf "$dst"
    mkdir -p "$(dirname "$dst")"
    cp -a "$src" "$dst"
  fi
}

clean_embedded_public() {
  local pub="$1"
  rm -rf "$pub/assets" "$pub/icons"
  rm -f "$pub/spa.html" "$pub/index.html" "$pub/manifest.webmanifest" \\
        "$pub/sw.js" "$pub/registerSW.js" "$pub/firebase-messaging-sw.js" \\
        "$pub/favicon.svg" "$pub"/workbox-*.js
}

merge_htaccess_preserving_php_handler() {
  local recommended="$1"
  local live="$2"
  local php_cmd="$3"

  [ -f "$recommended" ] || return 0
  if [ ! -f "$live" ]; then
    cp "$recommended" "$live"
    log "Installed $(basename "$live")"
    return 0
  fi

  if [ "$SYNC_HTACCESS" != true ]; then
    log "Preserved existing $live (pass --sync-htaccess to update while keeping mPanel PHP handler)."
    return 0
  fi

  local ts
  ts="$(date +%Y%m%d-%H%M%S)"
  cp "$live" "$live.bak.$ts"
  "$php_cmd" -r '
    $live = file_get_contents($argv[1]);
    $rec  = file_get_contents($argv[2]);
    $preserved = [];
    if (preg_match_all("/# php -- BEGIN[^\\n]*\\n.*?# php -- END[^\\n]*\\n?/s", $live, $m)) {
      foreach ($m[0] as $block) { $preserved[] = trim($block); }
    } elseif (preg_match_all("/^\\s*(?:AddHandler|SetHandler)\\s+.*(?:php|lsphp).*$/mi", $live, $m2)) {
      foreach ($m2[0] as $line) { $preserved[] = trim($line); }
    }
    $out = rtrim($rec) . "\\n";
    if (!empty($preserved)) {
      $out .= "\\n" . implode("\\n\\n", array_unique($preserved)) . "\\n";
    }
    file_put_contents($argv[1], $out);
  ' "$live" "$recommended"
  log "Updated $live (backup saved to $live.bak.$ts; mPanel PHP handler preserved if present)."
}

PHP_BIN="$(resolve_php)"
log "Using PHP CLI: $PHP_BIN ($("$PHP_BIN" -r 'echo PHP_VERSION;'))"
check_php_extensions "$PHP_BIN"

mkdir -p "$TARGET_DIR"
TARGET_DIR="$(cd "$TARGET_DIR" && pwd)"
IS_STAGED=false
if [ "$SCRIPT_DIR" != "$TARGET_DIR" ]; then
  IS_STAGED=true
fi

log "Package dir : $SCRIPT_DIR"
log "Target dir  : $TARGET_DIR (staged=$IS_STAGED)"
log "Profile     : type=$PKG_TYPE frontend=$PKG_FRONTEND vendor=$PKG_VENDOR docroot=$PKG_DOCROOT"

if [ "$DRY_RUN" = true ]; then
  log "Dry run complete. No files were modified."
  exit 0
fi

if [ "$PKG_TYPE" = "update" ] && [ ! -f "$TARGET_DIR/artisan" ]; then
  fail "Target dir does not look like an existing Laravel installation ($TARGET_DIR/artisan missing)."
fi

MAINT_ACTIVE=false
cleanup_maintenance() {
  if [ "$MAINT_ACTIVE" = true ] && [ -f "$TARGET_DIR/artisan" ] && [ -f "$TARGET_DIR/vendor/autoload.php" ]; then
    "$PHP_BIN" "$TARGET_DIR/artisan" up >/dev/null 2>&1 || true
    warn "Deployment interrupted; attempted to bring app out of maintenance mode."
  fi
}
trap cleanup_maintenance EXIT

if [ "$PKG_TYPE" = "update" ] && [ -f "$TARGET_DIR/vendor/autoload.php" ] && [ -f "$TARGET_DIR/.env" ]; then
  log "Putting application into maintenance mode..."
  if "$PHP_BIN" "$TARGET_DIR/artisan" down --retry=30 >/dev/null 2>&1; then
    MAINT_ACTIVE=true
  fi
fi

# 1. Sync application files when extracted to a separate staging folder
if [ "$IS_STAGED" = true ]; then
  log "Syncing code directories to $TARGET_DIR (preserving .env, storage/, .htaccess, .well-known/)..."
  for d in app config database resources routes; do
    sync_dir_clean "$SCRIPT_DIR/$d" "$TARGET_DIR/$d"
  done

  mkdir -p "$TARGET_DIR/bootstrap/cache" "$TARGET_DIR/public"
  cp "$SCRIPT_DIR/bootstrap/app.php" "$TARGET_DIR/bootstrap/app.php"
  [ -f "$SCRIPT_DIR/bootstrap/providers.php" ] && cp "$SCRIPT_DIR/bootstrap/providers.php" "$TARGET_DIR/bootstrap/providers.php"

  for f in artisan composer.json composer.lock .env.example; do
    [ -f "$SCRIPT_DIR/$f" ] && cp "$SCRIPT_DIR/$f" "$TARGET_DIR/$f"
  done
  chmod +x "$TARGET_DIR/artisan" || true

  for pf in index.php robots.txt favicon.ico; do
    [ -f "$SCRIPT_DIR/public/$pf" ] && cp "$SCRIPT_DIR/public/$pf" "$TARGET_DIR/public/$pf"
  done

  if [ "$PKG_FRONTEND" = "embedded" ]; then
    clean_embedded_public "$TARGET_DIR/public"
    for item in assets icons spa.html index.html manifest.webmanifest sw.js registerSW.js firebase-messaging-sw.js favicon.svg; do
      if [ -e "$SCRIPT_DIR/public/$item" ]; then
        cp -a "$SCRIPT_DIR/public/$item" "$TARGET_DIR/public/"
      fi
    done
    for wb in "$SCRIPT_DIR/public"/workbox-*.js; do
      [ -e "$wb" ] && cp -a "$wb" "$TARGET_DIR/public/"
    done
  else
    clean_embedded_public "$TARGET_DIR/public"
  fi

  if [ "$PKG_VENDOR" = "with" ] && [ -d "$SCRIPT_DIR/vendor" ]; then
    log "Swapping vendor/ cleanly..."
    if [ -d "$TARGET_DIR/vendor" ]; then
      rm -rf "$TARGET_DIR/vendor.old.$$"
      mv "$TARGET_DIR/vendor" "$TARGET_DIR/vendor.old.$$"
    fi
    cp -a "$SCRIPT_DIR/vendor" "$TARGET_DIR/vendor"
    rm -rf "$TARGET_DIR/vendor.old.$$"
  fi
else
  # In-place extraction: still enforce API-only cleanup when frontend=api
  if [ "$PKG_FRONTEND" = "api" ]; then
    clean_embedded_public "$TARGET_DIR/public"
  fi
fi

# 2. Ensure storage & bootstrap/cache directories exist with writable permissions (never deletes existing storage)
mkdir -p \\
  "$TARGET_DIR/bootstrap/cache" \\
  "$TARGET_DIR/storage/app/private" \\
  "$TARGET_DIR/storage/app/public" \\
  "$TARGET_DIR/storage/framework/cache/data" \\
  "$TARGET_DIR/storage/framework/sessions" \\
  "$TARGET_DIR/storage/framework/testing" \\
  "$TARGET_DIR/storage/framework/views" \\
  "$TARGET_DIR/storage/logs"

chmod -R u+rwX,g+rwX "$TARGET_DIR/storage" "$TARGET_DIR/bootstrap/cache" || true
rm -f "$TARGET_DIR"/bootstrap/cache/*.php

# 3. Safe .htaccess handling
if [ "$PKG_TYPE" = "update" ]; then
  merge_htaccess_preserving_php_handler "$SCRIPT_DIR/public/.htaccess.recommended" "$TARGET_DIR/public/.htaccess" "$PHP_BIN"
  merge_htaccess_preserving_php_handler "$SCRIPT_DIR/.htaccess.recommended" "$TARGET_DIR/.htaccess" "$PHP_BIN"
  if [ "$IS_STAGED" != true ]; then
    rm -f "$TARGET_DIR/public/.htaccess.recommended" "$TARGET_DIR/.htaccess.recommended"
  fi
else
  if [ "$IS_STAGED" = true ]; then
    [ ! -f "$TARGET_DIR/public/.htaccess" ] && cp "$SCRIPT_DIR/public/.htaccess" "$TARGET_DIR/public/.htaccess"
    [ ! -f "$TARGET_DIR/.htaccess" ] && cp "$SCRIPT_DIR/.htaccess" "$TARGET_DIR/.htaccess"
  fi
fi

# 4. Install Composer dependencies if vendor was omitted
  if [ "$PKG_VENDOR" = "without" ]; then
  COMPOSER_BIN="$(command -v composer || command -v composer.phar || true)"
  [ -n "$COMPOSER_BIN" ] || fail "Composer not found on server. Either install composer or re-package with --vendor=with."
  COMPOSER_FLAGS=(install --no-dev --optimize-autoloader --no-interaction --prefer-dist)
  if ! "$PHP_BIN" -m | grep -qi '^pcntl$'; then
    warn "PHP ext-pcntl not loaded in CLI; ignoring ext-pcntl for composer install (Horizon unused on shared hosting)."
    COMPOSER_FLAGS+=(--ignore-platform-req=ext-pcntl)
  fi
  if ! "$PHP_BIN" -m | grep -qi '^posix$'; then
    COMPOSER_FLAGS+=(--ignore-platform-req=ext-posix)
  fi
  log "Running composer \${COMPOSER_FLAGS[*]}..."
  (cd "$TARGET_DIR" && "$PHP_BIN" "$COMPOSER_BIN" "\${COMPOSER_FLAGS[@]}")
fi

# 5. Safe .env provisioning
if [ -f "$SCRIPT_DIR/.env.deploy" ]; then
  if [ ! -f "$TARGET_DIR/.env" ]; then
    cp "$SCRIPT_DIR/.env.deploy" "$TARGET_DIR/.env"
    chmod 600 "$TARGET_DIR/.env" || true
    log "Installed .env from packaged .env.deploy (chmod 600)."
  else
    warn "Existing $TARGET_DIR/.env kept untouched (.env.deploy ignored to prevent overwriting live config)."
  fi
  rm -f "$SCRIPT_DIR/.env.deploy" "$TARGET_DIR/.env.deploy"
fi

if [ ! -f "$TARGET_DIR/.env" ]; then
  if [ "$PKG_TYPE" = "fresh" ]; then
    cp "$TARGET_DIR/.env.example" "$TARGET_DIR/.env"
    chmod 600 "$TARGET_DIR/.env" || true
    "$PHP_BIN" "$TARGET_DIR/artisan" key:generate --force
    echo ""
    echo "======================================================================"
    echo "ACTION REQUIRED: Created $TARGET_DIR/.env from .env.example."
    echo "Please edit $TARGET_DIR/.env in mPanel File Manager / nano:"
    echo "  - APP_ENV=production, APP_DEBUG=false"
    echo "  - APP_URL=https://planape.mandalsoft.in"
    echo "  - DB_CONNECTION=mysql, DB_DATABASE, DB_USERNAME, DB_PASSWORD"
    echo "  - CORS_ALLOWED_ORIGINS=https://planape.web.app,https://theplanape.web.app"
    echo "  - FIREBASE_CREDENTIALS=storage/app/firebase-adminsdk.json"
    echo "Then re-run: bash $0 --target=$TARGET_DIR"
    echo "======================================================================"
    exit 0
  else
    fail "$TARGET_DIR/.env is missing on an update deployment!"
  fi
fi

# Generate APP_KEY if blank
if grep -qE '^APP_KEY=[[:space:]]*$' "$TARGET_DIR/.env"; then
  log "Generating missing APP_KEY..."
  "$PHP_BIN" "$TARGET_DIR/artisan" key:generate --force
fi

# Check common production .env pitfalls (non-fatal warnings)
if grep -qE '^APP_DEBUG=true' "$TARGET_DIR/.env"; then
  warn "APP_DEBUG=true is enabled in .env! Set APP_DEBUG=false for production."
fi
if grep -qE '^DB_CONNECTION=sqlite' "$TARGET_DIR/.env"; then
  warn "DB_CONNECTION=sqlite is active in .env! Switch to mysql for production hosting."
fi
if grep -qE '^QUEUE_CONNECTION=redis' "$TARGET_DIR/.env"; then
  warn "QUEUE_CONNECTION=redis is set; on shared hosting without Redis, use QUEUE_CONNECTION=database."
fi

# 6. Artisan discovery, migrations, seeds & caches
cd "$TARGET_DIR"
log "Running package discovery, clearing caches, migrating & seeding..."
"$PHP_BIN" artisan package:discover --ansi
"$PHP_BIN" artisan optimize:clear
"$PHP_BIN" artisan migrate --force

if [ "$RUN_SEED" = true ]; then
  "$PHP_BIN" artisan db:seed --force
fi

"$PHP_BIN" artisan optimize
"$PHP_BIN" artisan queue:restart >/dev/null 2>&1 || true

if [ "$MAINT_ACTIVE" = true ]; then
  "$PHP_BIN" artisan up
  MAINT_ACTIVE=false
fi

# Clean temporary in-place metadata if user ran directly in target root
if [ "$IS_STAGED" != true ]; then
  rm -f "$TARGET_DIR/DEPLOY_README.txt" "$TARGET_DIR/.deploy-meta.json"
fi

log "Deployment completed successfully!"
"$PHP_BIN" artisan migrate:status | tail -n 10 || true

APP_URL_VAL="$(grep -E '^APP_URL=' "$TARGET_DIR/.env" | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\\r' || true)"
if [ -n "$APP_URL_VAL" ]; then
  log "Verify live health endpoint: \${APP_URL_VAL%/}/api/v1/health"
fi
`;
}

function generateDeployReadme(meta, zipName) {
  const stepUpdate = meta.type === 'fresh'
    ? `1. Upload "${zipName}" to your app root OUTSIDE public_html (e.g. ~/apps/planape-backend/) and extract it.
2. Point your MilesWeb mPanel subdomain DocumentRoot to: ~/apps/planape-backend/public
3. Upload your Firebase Admin JSON to: ~/apps/planape-backend/storage/app/firebase-adminsdk.json
4. Run in mPanel Terminal/SSH:
     cd ~/apps/planape-backend
     bash deploy.sh
   (On first run without .env, deploy.sh creates .env and pauses so you can enter MySQL/Firebase settings, then re-run bash deploy.sh.)`
    : `1. Upload "${zipName}" to a temporary staging folder (e.g. ~/tmp/planape-update/) and extract it there.
   (Extracting to a temp folder lets deploy.sh put the live site into maintenance mode, remove stale files, and NEVER overwrite .env, storage/, or .htaccess.)
2. Run in mPanel Terminal/SSH:
     cd ~/tmp/planape-update
     bash deploy.sh --target=~/apps/planape-backend
   (Optional: pass --sync-htaccess if you want .htaccess updated while preserving mPanel PHP handler lines.)
3. Remove ~/tmp/planape-update after verification.`;

  return `PlanApe Backend Deployment Package
==================================
Archive  : ${zipName}
Type     : ${meta.type}
Frontend : ${meta.frontend}
Vendor   : ${meta.vendor}
DocRoot  : ${meta.docroot}
Built At : ${meta.createdAt}

Quick Deploy Steps (MilesWeb / Shared Linux Hosting)
----------------------------------------------------
${stepUpdate}

Notes:
- Required PHP CLI: >= 8.2 (if default 'php' is older, pass --php=/usr/local/bin/ea-php83).
- Cron jobs (every minute * * * * *):
    /path/to/php ~/apps/planape-backend/artisan schedule:run >> /dev/null 2>&1
    /path/to/php ~/apps/planape-backend/artisan queue:work database --stop-when-empty --max-time=50 --tries=3 >> /dev/null 2>&1
`;
}

function buildZipWithPhp(stagingDir, outputZipPath) {
  fs.mkdirSync(path.dirname(outputZipPath), { recursive: true });
  if (fs.existsSync(outputZipPath)) {
    fs.unlinkSync(outputZipPath);
  }

  const phpHelper = `
    $src = $argv[1];
    $out = $argv[2];
    $zip = new ZipArchive();
    if ($zip->open($out, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
        fwrite(STDERR, "Failed to create zip: $out\\n");
        exit(1);
    }
    $srcLen = strlen(rtrim($src, "/\\\\")) + 1;
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::SELF_FIRST
    );
    $count = 0;
    foreach ($it as $item) {
        $rel = str_replace("\\\\", "/", substr($item->getPathname(), $srcLen));
        if ($item->isDir()) {
            $zip->addEmptyDir($rel);
            if (method_exists($zip, "setExternalAttributesName")) {
                $zip->setExternalAttributesName($rel . "/", ZipArchive::OPSYS_UNIX, 040755 << 16);
            }
        } else {
            $zip->addFile($item->getPathname(), $rel);
            $count++;
            if (method_exists($zip, "setExternalAttributesName")) {
                $isExec = ($rel === "deploy.sh" || $rel === "artisan");
                $mode = $isExec ? 0100755 : 0100644;
                $zip->setExternalAttributesName($rel, ZipArchive::OPSYS_UNIX, $mode << 16);
            }
        }
    }
    $zip->close();
    echo "PACKED_FILES=$count\\n";
  `;

  execFileSync('php', ['-r', phpHelper, stagingDir, outputZipPath], { stdio: 'inherit' });
}

function makeTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function getGitHeadShort() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: BACKEND_ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  await promptMissingOptions(opts);
  validateOptions(opts);

  const timestamp = makeTimestamp();
  const gitCommit = getGitHeadShort();
  const defaultZipName = `planape-backend-${opts.type}-${opts.frontend}-${opts.vendor}-vendor-${timestamp}.zip`;
  const zipName = opts.customName
    ? (opts.customName.endsWith('.zip') ? opts.customName : `${opts.customName}.zip`)
    : defaultZipName;
  const outputZipPath = path.join(opts.outDir, zipName);

  fs.mkdirSync(opts.outDir, { recursive: true });
  const stagingDir = fs.mkdtempSync(path.join(opts.outDir, '.staging-'));
  console.log(`\n==> Staging deployment package (${opts.type} | frontend=${opts.frontend} | vendor=${opts.vendor} | docroot=${opts.docroot})`);

  try {
    // 1. Optional embedded frontend build
    if (opts.frontend === 'embedded') {
      if (!opts.skipFeBuild) {
        if (!fs.existsSync(path.join(FRONTEND_ROOT, 'node_modules'))) {
          runCommand('npm', ['ci'], FRONTEND_ROOT, 'Installing frontend dependencies...');
        }
        runCommand('npm', ['run', 'build:embedded'], FRONTEND_ROOT, 'Building embedded React PWA into backend/public...');
      } else {
        const spaPath = path.join(BACKEND_ROOT, 'public', 'spa.html');
        if (!fs.existsSync(spaPath)) {
          throw new Error('--skip-fe-build passed, but codebase/backend/public/spa.html does not exist.');
        }
        console.log('==> Reusing existing embedded frontend in codebase/backend/public/');
      }
    }

    // 2. Copy core Laravel application directories & files (strictly excluding secrets/runtime/dev files)
    for (const relDir of ALWAYS_COPY_DIRS) {
      copyFilteredRecursive(path.join(BACKEND_ROOT, relDir), path.join(stagingDir, relDir), (name) => {
        return name === '.git' || name === '.DS_Store' || name === 'Thumbs.db' || /\.sqlite/i.test(name);
      });
    }

    for (const relFile of ALWAYS_COPY_FILES) {
      const src = path.join(BACKEND_ROOT, relFile);
      if (fs.existsSync(src)) {
        const dest = path.join(stagingDir, relFile);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
      }
    }

    // 3. Embedded frontend public assets (only when frontend=embedded)
    if (opts.frontend === 'embedded') {
      const publicSrc = path.join(BACKEND_ROOT, 'public');
      const publicDst = path.join(stagingDir, 'public');
      for (const entry of fs.readdirSync(publicSrc, { withFileTypes: true })) {
        if (EMBEDDED_PUBLIC_DIRS.has(entry.name) && entry.isDirectory()) {
          copyFilteredRecursive(path.join(publicSrc, entry.name), path.join(publicDst, entry.name));
        } else if (entry.isFile() && (EMBEDDED_PUBLIC_FILES.has(entry.name) || /^workbox-.*\.js$/.test(entry.name))) {
          fs.copyFileSync(path.join(publicSrc, entry.name), path.join(publicDst, entry.name));
        }
      }
    }

    // 4. Fresh-only vs Update-only protection
    if (opts.type === 'fresh') {
      // Create empty storage skeleton + .gitignore placeholders (never copy local logs/views/sessions/keys)
      for (const relDir of STORAGE_SKELETON_DIRS) {
        fs.mkdirSync(path.join(stagingDir, relDir), { recursive: true });
        const gitignoreSrc = path.join(BACKEND_ROOT, relDir, '.gitignore');
        if (fs.existsSync(gitignoreSrc)) {
          fs.copyFileSync(gitignoreSrc, path.join(stagingDir, relDir, '.gitignore'));
        }
      }
      fs.mkdirSync(path.join(stagingDir, 'bootstrap', 'cache'), { recursive: true });
      const bsGitignore = path.join(BACKEND_ROOT, 'bootstrap', 'cache', '.gitignore');
      if (fs.existsSync(bsGitignore)) {
        fs.copyFileSync(bsGitignore, path.join(stagingDir, 'bootstrap', 'cache', '.gitignore'));
      }

      writeLf(path.join(stagingDir, 'public', '.htaccess'), generatePublicHtaccess(opts.frontend));
      writeLf(path.join(stagingDir, '.htaccess'), generateRootHtaccess(opts.docroot));

      if (opts.includeProdEnv) {
        fs.copyFileSync(path.join(BACKEND_ROOT, '.env.production'), path.join(stagingDir, '.env.deploy'));
        console.log('==> Packaged .env.production safely as .env.deploy (never overwrites existing .env on server)');
      }
    } else {
      // Update mode: NEVER include storage/, .env*, or direct .htaccess overwrites!
      writeLf(path.join(stagingDir, 'public', '.htaccess.recommended'), generatePublicHtaccess(opts.frontend));
      writeLf(path.join(stagingDir, '.htaccess.recommended'), generateRootHtaccess(opts.docroot));
    }

    // 5. Vendor packaging
    if (opts.vendor === 'with') {
      const localVendor = path.join(BACKEND_ROOT, 'vendor');
      if (opts.reuseLocalVendor) {
        if (!fs.existsSync(localVendor)) {
          throw new Error('--reuse-local-vendor passed, but codebase/backend/vendor/ does not exist.');
        }
        if (fs.existsSync(path.join(localVendor, 'phpunit'))) {
          console.warn('WARNING: Local vendor/ contains dev dependencies (phpunit). Prefer running without --reuse-local-vendor.');
        }
        copyFilteredRecursive(localVendor, path.join(stagingDir, 'vendor'), (name) => name === '.git');
      } else {
        if (fs.existsSync(localVendor)) {
          console.log('==> Pre-seeding staging vendor/ from local vendor/ (offline dev-dependency prune)...');
          copyFilteredRecursive(localVendor, path.join(stagingDir, 'vendor'), (name) => name === '.git');
        }
        const composerCacheDir = path.join(stagingDir, '.composer-cache');
        fs.mkdirSync(composerCacheDir, { recursive: true });
        const composerArgs = ['install', '--no-dev', '--optimize-autoloader', '--no-interaction', '--prefer-dist', '--no-scripts'];
        if (process.platform === 'win32') {
          composerArgs.push('--ignore-platform-req=ext-pcntl', '--ignore-platform-req=ext-posix');
        }
        try {
          runCommand(
            'composer',
            composerArgs,
            stagingDir,
            'Building clean production-only vendor/ in staging (local dev vendor/ untouched)...',
            { COMPOSER_CACHE_DIR: composerCacheDir },
          );
        } finally {
          fs.rmSync(composerCacheDir, { recursive: true, force: true });
        }
      }
    }

    // 6. Generate deploy.sh, .deploy-meta.json & DEPLOY_README.txt (all with LF line endings)
    const meta = {
      type: opts.type,
      frontend: opts.frontend,
      vendor: opts.vendor,
      docroot: opts.docroot,
      includeProdEnv: opts.includeProdEnv,
      gitCommit,
      createdAt: new Date().toISOString(),
    };

    writeLf(path.join(stagingDir, 'deploy.sh'), generateDeploySh(meta));
    writeLf(path.join(stagingDir, '.deploy-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
    writeLf(path.join(stagingDir, 'DEPLOY_README.txt'), generateDeployReadme(meta, zipName));

    // 7. Create deterministic ZIP using PHP ZipArchive
    console.log(`==> Creating archive: ${outputZipPath}`);
    buildZipWithPhp(stagingDir, outputZipPath);

    const sizeMb = (fs.statSync(outputZipPath).size / (1024 * 1024)).toFixed(2);
    console.log(`\nDONE! Package ready (${sizeMb} MB):`);
    console.log(`  ${outputZipPath}`);
    if (opts.includeProdEnv) {
      console.log('  SECURITY NOTE: Archive contains .env.deploy from .env.production — handle securely & delete after upload.');
    }
    console.log('\nNext steps are also inside DEPLOY_README.txt in the zip.\n');
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`\n[package-deploy ERROR] ${err.message}`);
  process.exit(1);
});
