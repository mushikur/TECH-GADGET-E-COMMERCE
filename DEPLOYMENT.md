# Deploy Unique shop

The Docker image serves the React storefront and the Express API on port 4000. Route HTTPS traffic to that port from your host or reverse proxy. The container uses a separate, persistent MongoDB replica set or MongoDB Atlas cluster. Checkout uses MongoDB transactions.

## Information and credentials

Share the hosting provider, public domain, and whether the current database should be migrated or the cloud database should start with the bundled demo catalog. Enter secrets in the host's server-side environment settings or an untracked environment file with restricted access.

- **MongoDB Atlas.** Put the application's connection string in `MONGODB_URI` with the intended database name. Use a dedicated database user with read and write access to that database. Grant network access to the hosting service and, during migration, to the machine running the tools. [Atlas connection setup](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Atlas network access](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/)
- **Cloudinary.** Set `MEDIA_STORAGE_PROVIDER=cloudinary` and supply `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. An S3-compatible provider is also supported using the corresponding variables in `server/.env.example`. [Find Cloudinary credentials](https://cloudinary.com/documentation/finding_your_credentials_tutorial)
- **Hosting.** Grant deployment access to the project or configure the image from your host dashboard. Use the public HTTPS origin as `CLIENT_ORIGIN`. The host creates the HTTPS certificate or routes traffic through an existing proxy.
- **Store owner.** A fresh database needs an owner email and a one-time admin password. When migrating a database with an existing owner account, use that account. Public support numbers are entered in **Admin → Settings → Store contact**. WhatsApp opens the configured number's chat for a customer to initiate a call there. [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934/)

## Build the container

```sh
docker build -t tech-gadget .
```

Set the following variables in your hosting provider’s secret and environment configuration. For the example Docker commands, put the same settings in an untracked `.env.production` file. Use the production HTTPS origin without a trailing slash.

| Setting | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `SERVE_STOREFRONT` | `true` for hosting the frontend and API together |
| `MONGODB_URI` | Persistent MongoDB replica-set connection string with the store database name |
| `CLIENT_ORIGIN` | Public website origin, such as `https://shop.example.com` |
| `JWT_ACCESS_SECRET` | Unique random secret, at least 32 characters |
| `PAYMENT_CONFIG_SECRET` | Separate random encryption secret, at least 32 characters |
| `COURIER_CONFIG_SECRET` | Separate random encryption secret, at least 32 characters |
| `MEDIA_STORAGE_PROVIDER` | `cloudinary` or `s3`, with its corresponding credentials from `server/.env.example` |
| `TRUST_PROXY` | `true` when the app receives traffic through one trusted proxy |

Keep the secrets stable across redeployments. Put the reverse proxy in front of the container when trusting proxy headers. The default web build contacts `/api/v1` on the same origin.

## Provision the database and Admin account

Run these commands once for a new production database. If you want to carry over the existing products, prices, customers, and admin edits, restore the current database first. Run the add-only index task again when a release adds indexes. The demo catalog command adds missing products using stable identifiers. Existing products, stock, categories and Admin edits stay in the configured MongoDB database across container replacements. The bundled demo photos ship inside the image. Re-run the seed when changing the public domain to refresh demo media URLs.

```sh
docker run --rm --env-file .env.production tech-gadget npm run db:indexes -w @tech-commerce/server
docker run --rm --env-file .env.production tech-gadget npm run db:seed-demo -w @tech-commerce/server
```

Supply `ADMIN_BOOTSTRAP_EMAIL` and a unique `ADMIN_BOOTSTRAP_PASSWORD` through a temporary, untracked environment file or the hosting provider’s one-off service command. Choose a password of at least 10 characters with letters and numbers.

```sh
docker run --rm --env-file .env.production --env-file .env.admin-bootstrap tech-gadget npm run db:seed-admin -w @tech-commerce/server
```

Open `/admin/login` with the supplied email and password. Manage your email and password under **Admin → Settings → Admin login credentials**. Remove the bootstrap secret from the deployment environment after creating the account.

## Move an existing local store

1. Back up MongoDB and `.data/media/` before moving. Pause writes for the final copy. Use the MongoDB Database Tools to archive just the application database and restore it into a fresh destination database. Use the tools' `--config` option to supply the connection URIs from restricted YAML files, and use `--dryRun` to check the destination namespace before restoring. See the official instructions for source and target server version compatibility. [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) · [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/)
2. Keep the existing user accounts and catalog records by pointing the production app to the restored database. Reuse existing payment and courier encryption keys if migrating encrypted settings, or re-enter provider credentials in the new environment.
3. From the checkout with the original files, load the production MongoDB and media credentials. Run `node --env-file=.env.production server/dist/scripts/promote-brand-media.js` to see which logo and favicon files are ready to migrate. Add `--apply` to publish them to the cloud provider. The command preserves asset references and leaves the source files available for recovery. If there is no local logo file, upload the original picture in the deployed admin panel after verifying cloud storage.
4. Run the index and demo seed commands against the destination. Check existing counts and custom prices before accepting orders.

## Run and verify

```sh
docker run -d --restart unless-stopped --name tech-gadget --env-file .env.production -p 127.0.0.1:4000:4000 tech-gadget
docker run --rm --env-file .env.production tech-gadget npm run db:verify-deployment -w @tech-commerce/server
```

The verification command checks a MongoDB transaction and uploads, fetches, and cleans up a disposable cloud image. Verify `/api/v1/health`, `/shop`, `/admin/login`, the category list and product images on the public HTTPS origin. Check that the logo and demo products remain after replacing the application container. Before opening orders to customers, review demo prices and stock and configure the delivery locations and rates you actually serve. The default checkout supports COD. Enable live payments and courier integrations after validating them with your provider accounts.

In **Admin → Settings → Store logo**, choose an image, preview it, and click **Save logo**. In development without a storage provider, uploads are kept in `.data/media/`. To publish a logo on a deployed store, upload the original again from the deployed Admin panel so the image is stored by its configured Cloudinary or S3 provider.
