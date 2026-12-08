# /tmp

A personal utility for moving files and text between devices through short-lived drops, without signing in on the receiving device.

## Language

### People

**Owner**:
The single person who can create and manage **Drops**.
_Avoid_: Admin, user, uploader

**Recipient**:
Anyone who uses a **Retrieval code** without signing in, either to open a **Drop** or to add **Items** to an **Open drop**.
_Avoid_: Viewer, guest, downloader

### Content

**Drop**:
A bundle of one or more **Items** that share one **Retrieval code** and one **Expiry**.
_Avoid_: Upload, share, bundle, paste

**Open drop**:
A **Drop** that is still accepting **Items**. An **Owner** can create one empty so that someone on another device can add **Items** using its **Retrieval code**.
_Avoid_: Upload request, inbox, draft

**Sealed drop**:
A **Drop** that no longer accepts **Items**. Its contents are fixed until **Expiry** or deletion.
_Avoid_: Published drop, finalised drop, locked drop

**Item**:
A single piece of content inside a **Drop**: either a **File item** or a **Text item**.
_Avoid_: Attachment, entry

**File item**:
An **Item** holding binary content with a filename and MIME type. Images are file items.
_Avoid_: Image item, blob

**Text item**:
An **Item** holding plain text. A link is a text item whose content is a URL.
_Avoid_: Link item, note, snippet

### Access

**Retrieval code**:
The short case-insensitive code that opens a **Drop**, typed by hand or embedded in the **Drop link**.
_Avoid_: Share token, password, PIN, key

**Drop link**:
The URL form of a **Retrieval code** (`/d/{code}`).
_Avoid_: Share link, shareable URL

**Expiry**:
The moment after which a **Drop** and all its **Items** stop being retrievable and are removed.
_Avoid_: TTL, lifetime
