from flask import Flask, render_template, jsonify, request
import requests
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
import hashlib
import time
import logging

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_updated": 0
}
CACHE_TTL = 3600  # 1 hour in seconds

class HTMLReleaseNotesParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.updates = []
        self.current_type = None
        self.current_html = []
        self.current_text = []
        self.in_h3 = False
        
    def handle_starttag(self, tag, attrs):
        if tag == 'h3':
            self.save_current_update()
            self.in_h3 = True
            self.current_type = ""
        else:
            attr_str = "".join(f' {k}="{v}"' for k, v in attrs)
            self.current_html.append(f"<{tag}{attr_str}>")
            
    def handle_endtag(self, tag):
        if tag == 'h3':
            self.in_h3 = False
        else:
            self.current_html.append(f"</{tag}>")
            
    def handle_data(self, data):
        if self.in_h3:
            self.current_type += data
        else:
            self.current_html.append(data)
            self.current_text.append(data)
            
    def save_current_update(self):
        html_str = "".join(self.current_html).strip()
        text_str = "".join(self.current_text).strip()
        text_str = " ".join(text_str.split())
        
        if html_str or text_str:
            update_type = (self.current_type or "Update").strip()
            self.updates.append({
                "type": update_type,
                "html": html_str,
                "text": text_str
            })
            
        self.current_html = []
        self.current_text = []

    def feed_and_get(self, html_content):
        self.feed(html_content)
        self.save_current_update()
        return self.updates

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
    except Exception as e:
        logging.error(f"Error fetching feed: {e}")
        raise e
        
    try:
        root = ET.fromstring(response.content)
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        
        entries = root.findall("atom:entry", ns)
        all_updates = []
        
        for entry in entries:
            title = entry.find("atom:title", ns).text or ""
            updated = entry.find("atom:updated", ns).text or ""
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            link = link_el.attrib['href'] if link_el is not None else ""
            content_el = entry.find("atom:content", ns)
            
            content_html = content_el.text if content_el is not None else ""
            
            parser = HTMLReleaseNotesParser()
            updates = parser.feed_and_get(content_html)
            
            for idx, u in enumerate(updates):
                unique_str = f"{title}-{u['type']}-{u['text'][:50]}"
                uid = hashlib.md5(unique_str.encode('utf-8')).hexdigest()
                
                all_updates.append({
                    "id": uid,
                    "date": title,
                    "updated_iso": updated,
                    "type": u["type"],
                    "html": u["html"],
                    "text": u["text"],
                    "link": link
                })
                
        return all_updates
    except Exception as e:
        logging.error(f"Error parsing feed: {e}")
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes", methods=["GET"])
def get_release_notes():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    current_time = time.time()
    
    if force_refresh or not cache["data"] or (current_time - cache["last_updated"]) > CACHE_TTL:
        try:
            updates = fetch_and_parse_feed()
            cache["data"] = updates
            cache["last_updated"] = current_time
            logging.info("Feed cache updated successfully.")
        except Exception as e:
            # If fetch fails and we have cached data, fall back to cached data
            if cache["data"]:
                logging.warning("Fetch failed. Serving stale cached data.")
                return jsonify({
                    "success": True,
                    "updates": cache["data"],
                    "source": "stale_cache",
                    "error": str(e)
                })
            return jsonify({
                "success": False,
                "error": f"Failed to fetch release notes: {str(e)}"
            }), 500
            
    return jsonify({
        "success": True,
        "updates": cache["data"],
        "source": "cache" if not force_refresh else "live"
    })

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
