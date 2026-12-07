# Pest, for the test explorer's live test, installed from the committed
# composer.lock, which holds each package at an exact commit. Composer is the
# official image, pinned by digest; move it to a newer composer:2 digest. To
# move Pest, see pest/composer.json. It lands in /opt/pest, outside the paths
# the stub generator reads, so it adds no declarations to the stubs.
FROM composer@sha256:5b2137f112f939a92788ceb5e55f54859d9dbf467a44037cf7760bdda949f365 AS pest
COPY pest/composer.json pest/composer.lock /opt/pest/
RUN composer install --working-dir=/opt/pest --no-interaction --no-progress --no-scripts --prefer-dist
# Pest takes the folder it is installed in as the project's and stops when that has no tests folder. Run from
# here against another project, it finds the tests it is given and names them by their full paths.
RUN mkdir /opt/pest/tests

# The PHP that generates the stubs (npm run generate:stubs) and that the
# debugger's live test runs. Pinned by digest so the stubs are reproducible;
# move the pin to a newer php:8.5-cli digest to pick up a PHP release, then
# regenerate and review the diff in stubs/.
FROM php:8.5-cli@sha256:e33c9c494e41d56e18c4e9609b98dbdeac68682916cd7d2917582492a6e15618

# Xdebug, built from the publisher's source archive. No updater follows this
# pin: to move it, take the version and the SHA-256 from the "source" link on
# https://xdebug.org/download (the digest is in the link's title).
# The build tools come from the base image's package index and are removed
# again; apt packages are not pinned, because the digest above fixes the index
# they are read from only loosely and they do not end up in the image.
ARG XDEBUG_VERSION=3.5.3
ARG XDEBUG_SHA256=f073de91bea046106abf4d6071c963ea71e58571df6ce58948ceca89d121cb2d
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends $PHPIZE_DEPS; \
    curl -fsSL -o /tmp/xdebug.tgz "https://xdebug.org/files/xdebug-${XDEBUG_VERSION}.tgz"; \
    echo "${XDEBUG_SHA256}  /tmp/xdebug.tgz" | sha256sum -c -; \
    pecl install /tmp/xdebug.tgz; \
    rm -rf /tmp/xdebug.tgz /tmp/pear; \
    apt-get purge -y --auto-remove $PHPIZE_DEPS; \
    rm -rf /var/lib/apt/lists/*

# Xdebug is installed and left off, so the stubs do not gain its declarations.
# A run that wants it adds -dzend_extension=xdebug.

# PHPUnit, for the test explorer's live test. The PHAR is checked against its
# detached signature with the release key, whose fingerprint is the one the
# PHPUnit manual prints (docs.phpunit.de, Installation, "Verifying PHPUnit PHAR
# Releases"). No updater follows this pin: to move it, pick a release on
# https://phar.phpunit.de/ that is at least a week old and change the version.
# It is a PHAR, so it adds no declarations to the stubs either.
ARG PHPUNIT_VERSION=12.5.45
ARG PHPUNIT_SIGNER=D8406D0D82947747293778314AA394086372C20A
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends gnupg dirmngr; \
    curl -fsSL -o /usr/local/bin/phpunit "https://phar.phpunit.de/phpunit-${PHPUNIT_VERSION}.phar"; \
    curl -fsSL -o /tmp/phpunit.asc "https://phar.phpunit.de/phpunit-${PHPUNIT_VERSION}.phar.asc"; \
    export GNUPGHOME="$(mktemp -d)"; \
    gpg --batch --keyserver keys.openpgp.org --recv-keys "${PHPUNIT_SIGNER}"; \
    gpg --batch --status-fd 1 --verify /tmp/phpunit.asc /usr/local/bin/phpunit | grep -q "^\[GNUPG:\] VALIDSIG ${PHPUNIT_SIGNER} "; \
    gpgconf --kill all; \
    rm -rf "$GNUPGHOME" /tmp/phpunit.asc; \
    chmod +x /usr/local/bin/phpunit; \
    apt-get purge -y --auto-remove gnupg dirmngr; \
    rm -rf /var/lib/apt/lists/*

# PHPStan and PHP CS Fixer, for the live tests of the problems and formatting a
# project's own copies give. Each PHAR is checked against the SHA-256 GitHub
# records for the release asset. No updater follows these pins: to move one,
# pick a release at least a week old and take its digest with
# gh api repos/phpstan/phpstan/releases/tags/<tag> (or PHP-CS-Fixer/PHP-CS-Fixer).
# They are PHARs, so they add no declarations to the stubs.
ARG PHPSTAN_VERSION=2.3.7
ARG PHPSTAN_SHA256=87fa9aa451bb9b61d7c65d40ec7d14d5bab67e3ad74ce75a09b3140d6f22631a
ARG PHP_CS_FIXER_VERSION=v3.95.32
ARG PHP_CS_FIXER_SHA256=5c5358423ee19cc73e436da1bf0f0171bf3ce99efd2e323fe5e312795f7763b1
RUN set -eux; \
    curl -fsSL -o /usr/local/bin/phpstan "https://github.com/phpstan/phpstan/releases/download/${PHPSTAN_VERSION}/phpstan.phar"; \
    echo "${PHPSTAN_SHA256}  /usr/local/bin/phpstan" | sha256sum -c -; \
    curl -fsSL -o /usr/local/bin/php-cs-fixer "https://github.com/PHP-CS-Fixer/PHP-CS-Fixer/releases/download/${PHP_CS_FIXER_VERSION}/php-cs-fixer.phar"; \
    echo "${PHP_CS_FIXER_SHA256}  /usr/local/bin/php-cs-fixer" | sha256sum -c -; \
    chmod +x /usr/local/bin/phpstan /usr/local/bin/php-cs-fixer

# Psalm and PHP_CodeSniffer (phpcs and phpcbf), the same way: each PHAR is
# checked against the digest GitHub records for the release asset. To move one,
# take the digest with gh api repos/vimeo/psalm/releases/tags/<tag> (or
# PHPCSStandards/PHP_CodeSniffer).
ARG PSALM_VERSION=7.23.0
ARG PSALM_SHA256=d109cba727a4b836e283c37e502300f468d4a99c2507b14436f573f7b2b2f2b0
ARG PHPCS_VERSION=4.0.4
ARG PHPCS_SHA256=4b010cd21d8bc8a17e2504792e3c77ef8259126f24caf7eafe7eddef1fa871e9
ARG PHPCBF_SHA256=0b3b8c5571543e94452f6edec0d7e924b287a64c13b73d8dcf3d25f0ee004948
RUN set -eux; \
    curl -fsSL -o /usr/local/bin/psalm "https://github.com/vimeo/psalm/releases/download/${PSALM_VERSION}/psalm.phar"; \
    echo "${PSALM_SHA256}  /usr/local/bin/psalm" | sha256sum -c -; \
    curl -fsSL -o /usr/local/bin/phpcs "https://github.com/PHPCSStandards/PHP_CodeSniffer/releases/download/${PHPCS_VERSION}/phpcs.phar"; \
    echo "${PHPCS_SHA256}  /usr/local/bin/phpcs" | sha256sum -c -; \
    curl -fsSL -o /usr/local/bin/phpcbf "https://github.com/PHPCSStandards/PHP_CodeSniffer/releases/download/${PHPCS_VERSION}/phpcbf.phar"; \
    echo "${PHPCBF_SHA256}  /usr/local/bin/phpcbf" | sha256sum -c -; \
    chmod +x /usr/local/bin/psalm /usr/local/bin/phpcs /usr/local/bin/phpcbf

# Pest, from the first stage. Run it as php /opt/pest/vendor/bin/pest in a project.
COPY --from=pest /opt/pest /opt/pest

# The PHP manual's source, whose words the stub generator writes into the stubs as
# doc comments. The manual is (c) the PHP Documentation Group, under the Creative
# Commons Attribution 3.0 License. Pinned by commit, which git checks as it
# fetches. No updater follows this pin: to move it, take a commit of
# github.com/php/doc-en that is at least a week old, then regenerate and review
# the diff in stubs/. Only what the generator reads is kept.
ARG PHP_MANUAL_COMMIT=0af738075e16a7ea2f263a60fa43429910a01d16
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends git; \
    git init -q /tmp/manual; \
    git -C /tmp/manual fetch -q --depth 1 https://github.com/php/doc-en "${PHP_MANUAL_COMMIT}"; \
    git -C /tmp/manual checkout -q FETCH_HEAD; \
    mkdir -p /opt/php-manual/language/oop5 /opt/php-manual/appendices; \
    mv /tmp/manual/language/oop5/magic.xml /opt/php-manual/language/oop5/; \
    mv /tmp/manual/reference /tmp/manual/language-snippets.ent /opt/php-manual/; \
    mv /tmp/manual/appendices/reserved.constants.core.xml /tmp/manual/appendices/reserved.constants.standard.xml /tmp/manual/appendices/tokens.xml /opt/php-manual/appendices/; \
    mv /tmp/manual/language/predefined /tmp/manual/language/control-structures /opt/php-manual/language/; \
    rm -rf /tmp/manual; \
    apt-get purge -y --auto-remove git; \
    rm -rf /var/lib/apt/lists/*
