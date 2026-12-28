type HomeBannerProps = {
  text: string
  /** The first action is the leading one when there are two. */
  actions: { label: string; onClick: () => void }[]
}

export function HomeBanner({ text, actions }: HomeBannerProps) {
  return (
    <div className="banner" role="status">
      <p>{text}</p>
      <div className="banner__actions">
        {actions.map(({ label, onClick }, index) => (
          <button
            key={label}
            type="button"
            className={`button ${
              index === 0 && actions.length > 1 ? 'button--primary' : 'button--secondary'
            }`}
            onClick={onClick}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
