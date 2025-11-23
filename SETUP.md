# 🚀 StudyCamp Shortener - Setup Guide

## 1. Push to GitHub

First, you need to get this code onto your GitHub repository.

1.  **Create a new Repository** on GitHub (e.g., `studycamp-shortener`).
2.  **Run these commands** in your local terminal:

```bash
# Initialize Git
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit: Fastify + Redis + Docker stack"

# Link to your new GitHub repo (Replace URL with yours)
git remote add origin https://github.com/YOUR_USERNAME/studycamp-shortener.git

# Push
git push -u origin master
```

## 2. Launch in Codespaces

Once the code is on GitHub:

1.  Go to your repository page.
2.  Click the green **Code** button.
3.  Select the **Codespaces** tab.
4.  Click **Create codespace on master**.

GitHub will read the `.devcontainer` folder and automatically:

- Install Node.js, Docker, and Docker Compose.
- Spin up the Postgres Database and Redis Cache.

## 3. Run the Project

Inside the Codespaces terminal:

1.  **Install Dependencies**:

    ```bash
    npm install
    ```

2.  **Setup Database**:

    ```bash
    # Push the schema to the Postgres container
    npx prisma db push
    ```

3.  **Start the Server**:
    ```bash
    npm start
    ```

## 4. Access the App

- Codespaces will show a popup "Application running on port 80".
- Click **Open in Browser**.
- You will see the Landing Page!

### Useful Commands

- **View Logs**: `docker-compose logs -f`
- **Restart DB**: `docker-compose restart db`
