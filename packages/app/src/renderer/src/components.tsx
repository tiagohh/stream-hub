export function ComingNext({ children = "Coming next" }: { children?: string }) {
  return <span className="chip accent">{children}</span>;
}

// Shown on screens that still display sample data, so nothing looks connected when it is not.
export function PreviewBanner({ what }: { what: string }) {
  return (
    <div className="callout warn" role="note" style={{ marginBottom: "18px" }}>
      <div>
        <b>
          <ComingNext /> {what}
        </b>
        Sample data for now. Platform login and the real scheduler are the next milestones (see
        docs/STATUS.md).
      </div>
    </div>
  );
}
