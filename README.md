# BigQuery Release Notes Explorer

A web application built with Python Flask, HTML, CSS, and JavaScript that fetches, parses, and displays the latest Google Cloud BigQuery release notes. It provides search and category filtering capabilities, as well as a custom composer to edit and share specific updates directly to X (formerly Twitter).

## Features

*   **Granular Release Parsing**: Deconstructs multi-update entries into distinct, typed updates (Features, Breaking Changes, Announcements, Issues, and Changes) for easier consumption.
*   **Search and Filters**: Live keyword search and category filters to locate specific releases quickly.
*   **Dashboard Statistics**: A summary panel highlighting the count of updates by release type.
*   **Manual and Automatic Cache Refresh**: Local cache prevents redundant API calls to Google's feeds. A refresh control allows manual cache bypass and real-time syncing.
*   **Interactive Tweet Composer**: A modal dialog containing multiple layout templates (Standard, Tech Lead, and Minimalist), custom hashtag toggles, character counts, and an SVG length warning circle.
*   **Twitter Web Intent Integration**: Automatically opens a pre-filled web-sharing dialog to publish the formatted update text.

## Tech Stack

*   **Backend**: Python 3, Flask, Requests
*   **Frontend**: Vanilla HTML5, Vanilla CSS3, Vanilla JavaScript (ES6)

## Setup and Installation

### Prerequisites

*   Python 3.8 or higher installed on your system.

### Steps

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/PryBomb/BigQuery-Release-.git
    cd BigQuery-Release-
    ```

2.  **Set up a virtual environment**:
    ```bash
    python -m venv venv
    ```

3.  **Activate the virtual environment**:
    *   **Windows (PowerShell)**:
        ```powershell
        .\venv\Scripts\Activate.ps1
        ```
    *   **Windows (Command Prompt)**:
        ```cmd
        .\venv\Scripts\activate.bat
        ```
    *   **macOS/Linux**:
        ```bash
        source venv/bin/activate
        ```

4.  **Install dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

5.  **Run the application**:
    ```bash
    python app.py
    ```

6.  **Access the application**:
    Open your web browser and navigate to `http://127.0.0.1:5000`.
