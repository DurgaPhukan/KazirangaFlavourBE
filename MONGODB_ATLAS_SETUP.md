# MongoDB Atlas Setup Guide

## 🌐 Setting up MongoDB Atlas (Cloud Database)

### Step 1: Create MongoDB Atlas Account
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Click **"Try Free"** or **"Sign In"**
3. Create an account or sign in with Google

### Step 2: Create a Cluster
1. After logging in, click **"Build a Database"**
2. Choose **FREE** tier (M0 Sandbox)
3. Select your cloud provider: **AWS**, **Google Cloud**, or **Azure**
4. Choose a region closest to you
5. Name your cluster (or keep default)
6. Click **"Create Cluster"** (takes 1-3 minutes)

### Step 3: Create Database User
1. In the **Security** section, click **"Database Access"**
2. Click **"Add New Database User"**
3. Choose **"Password"** authentication
4. Create username and password (save these!)
   - Username: `kaziranga_admin` (example)
   - Password: Generate a secure password
5. Set user privileges to **"Read and write to any database"**
6. Click **"Add User"**

### Step 4: Whitelist IP Address
1. In the **Security** section, click **"Network Access"**
2. Click **"Add IP Address"**
3. For development, click **"Allow Access from Anywhere"** (0.0.0.0/0)
   - ⚠️ For production, whitelist specific IPs
4. Click **"Confirm"**

### Step 5: Get Connection String
1. Go back to **"Database"** section
2. Click **"Connect"** on your cluster
3. Select **"Connect your application"**
4. Choose:
   - **Driver:** Node.js
   - **Version:** 5.5 or later
5. Copy the connection string, it looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

### Step 6: Update .env File
1. Open `d:\Projects\KazirangaFlavours\KazirangaFlavoursBE\.env`
2. Replace the placeholders in MONGODB_URI:

**Before:**
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/kaziranga-flavours?retryWrites=true&w=majority
```

**After (example):**
```env
MONGODB_URI=mongodb+srv://kaziranga_admin:MySecurePass123@cluster0.abc123.mongodb.net/kaziranga-flavours?retryWrites=true&w=majority
```

Replace:
- `<username>` → Your database username (e.g., `kaziranga_admin`)
- `<password>` → Your database password (URL encode if it contains special characters)
- `<cluster-url>` → Your cluster URL (e.g., `cluster0.abc123.mongodb.net`)

**Important:** Add `/kaziranga-flavours` before the `?` to specify the database name

### Step 7: Test Connection
```bash
npm run dev
```

You should see:
```
✅ MongoDB Connected: cluster0-shard-00-00.xxxxx.mongodb.net
🚀 Server is running on http://localhost:3001
```

### Step 8: Seed Database (Optional)
```bash
npm run seed
```

## 📝 Complete Example

If your credentials are:
- Username: `myuser`
- Password: `MyPass123`
- Cluster: `cluster0.abc12.mongodb.net`

Your connection string should be:
```env
MONGODB_URI=mongodb+srv://myuser:MyPass123@cluster0.abc12.mongodb.net/kaziranga-flavours?retryWrites=true&w=majority
```

## ⚠️ Important Notes

### URL Encoding Special Characters
If your password contains special characters like `@`, `#`, `$`, etc., you must URL encode them:
- `@` → `%40`
- `#` → `%23`
- `$` → `%24`
- `%` → `%25`
- `/` → `%2F`
- `:` → `%3A`

Example:
- Password: `P@ss#123`
- Encoded: `P%40ss%23123`

### Security Best Practices
1. **Never commit `.env` file** to Git
2. Use strong passwords (letters, numbers, symbols)
3. For production: Whitelist specific IP addresses only
4. Rotate credentials periodically
5. Use environment variables in deployment platforms

### Connection String Format
```
mongodb+srv://<username>:<password>@<cluster-url>/<database-name>?retryWrites=true&w=majority
```

Components:
- `mongodb+srv://` - Protocol for Atlas (includes SRV DNS lookup)
- `<username>:<password>` - Database user credentials
- `@<cluster-url>` - Your cluster hostname
- `/<database-name>` - Database name (kaziranga-flavours)
- `?retryWrites=true&w=majority` - Connection options

## 🔧 Troubleshooting

### Error: "Authentication failed"
- Check username and password are correct
- Check password is URL encoded if it has special characters
- Verify user has correct permissions

### Error: "Connection timeout"
- Check if IP address is whitelisted
- Verify internet connection
- Wait a few minutes if cluster was just created

### Error: "Server selection timed out"
- Check cluster is running (not paused)
- Verify connection string format
- Check network/firewall settings

## 🎯 Quick Setup Checklist

- [ ] Create MongoDB Atlas account
- [ ] Create free cluster
- [ ] Create database user
- [ ] Whitelist IP address (0.0.0.0/0 for development)
- [ ] Copy connection string
- [ ] Update `.env` file with connection string
- [ ] Add `/kaziranga-flavours` database name
- [ ] URL encode password if needed
- [ ] Test with `npm run dev`
- [ ] Seed database with `npm run seed`

## 🌟 Benefits of MongoDB Atlas

✅ **No local MongoDB installation needed**
✅ **Free tier available** (512 MB storage)
✅ **Automatic backups**
✅ **Built-in monitoring**
✅ **Global deployment options**
✅ **Easy scaling**
✅ **99.995% uptime SLA** (paid tiers)

---

**Ready to go!** Your backend will now use MongoDB Atlas cloud database instead of local MongoDB.
