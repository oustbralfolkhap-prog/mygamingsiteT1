// Every admin-facing date/time display is pinned to this fixed zone so a
// timestamp (and later, a daily/weekly report) means the same real-world
// moment to every admin, regardless of where they are or what their own
// device's timezone is set to. Deliberately different from the player-facing
// frontend, which should keep showing each player their own local time.
export const ADMIN_TIMEZONE = 'Asia/Karachi'
