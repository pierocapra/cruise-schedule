import { cn } from "@/lib/utils";

// Invented schedule. mine = the rows the app picks out for the theatre crew.
const ROWS = [
  { time: "10:00", title: "Morning trivia", department: "Cruise Staff" },
  { time: "11:00", title: "Tech call: lighting cues", department: "Production Theatre", mine: true },
  { time: "13:30", title: "Napkin folding", department: "Guest Services" },
  { time: "15:30", title: "Poolside band", department: "Live Music" },
  { time: "16:00", title: "Cast rehearsal", department: "Production Theatre", mine: true },
  { time: "18:00", title: "Sail-away party", department: "Cruise Staff" },
  { time: "20:30", title: "Production show", department: "Production Theatre", mine: true },
  { time: "22:00", title: "Karaoke", department: "Cruise Staff" },
];

const CALLS = [
  { call: "10:45", title: "Tech call: lighting cues", times: "11:00–12:00" },
  { call: "19:45", title: "Production show", times: "20:30–21:45" },
];

const MARKER_START_MS = 500;
const MARKER_STEP_MS = 450;

/**
 * What the app does, as a picture: the ship's schedule with one department's
 * rows highlighted, and the message a crew member gets. Plays once; people who
 * ask for less motion see the finished picture straight away.
 */
export function ScheduleGraphic() {
  const mine = ROWS.filter((row) => row.mine);

  return (
    <div
      role="img"
      aria-label="A ship's entertainment schedule with the theatre department's three events highlighted, and the message a crew member receives with her two calls for the day."
      className="mx-auto w-full max-w-lg"
    >
      <div aria-hidden="true">
        {/* The printed schedule */}
        <div className="-rotate-2 bg-white px-5 pt-5 pb-16 text-[#15181d] shadow-2xl shadow-black/40 sm:px-7 sm:pt-6">
          <p className="font-heading text-lg font-semibold">Entertainment schedule</p>
          <p className="mb-3 text-sm text-[#5b6470]">MS Example, Saturday 14 November</p>

          <ul className="text-[13px] sm:text-sm">
            {ROWS.map((row) => (
              <li
                key={row.time}
                className="relative isolate grid grid-cols-[3rem_1fr_auto] gap-2 border-t border-[#dfe2e7] px-1 py-1.5"
              >
                {row.mine && (
                  <span
                    className="absolute inset-x-0 inset-y-0.5 -z-10 origin-left bg-[#ffdf7e] motion-safe:animate-[marker_400ms_ease-out_both]"
                    style={{
                      animationDelay: `${MARKER_START_MS + mine.indexOf(row) * MARKER_STEP_MS}ms`,
                    }}
                  />
                )}
                <span className="tabular-nums">{row.time}</span>
                <span className={cn(row.mine && "font-semibold")}>{row.title}</span>
                <span className={cn("text-right", !row.mine && "text-[#5b6470]")}>
                  {row.department}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* The message: modelled on the ones the app writes */}
        <div
          className="relative -mt-12 ml-auto w-fit max-w-[88%] rotate-1 rounded-2xl rounded-br-sm bg-[#dcf5e3] px-4 py-3 text-[13px] leading-relaxed text-[#15181d] shadow-xl shadow-black/40 motion-safe:animate-[message_450ms_ease-out_both] sm:text-sm"
          style={{ animationDelay: `${MARKER_START_MS + mine.length * MARKER_STEP_MS + 150}ms` }}
        >
          <p className="font-semibold">📅 Maya Reed · Sat 14 Nov</p>
          {CALLS.map(({ call, title, times }) => (
            <div key={call} className="mt-2">
              <p>
                🔔 <span className="font-semibold">Call {call}</span> {title}
              </p>
              <p>🕒 {times}&nbsp; 📍 Theatre</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}