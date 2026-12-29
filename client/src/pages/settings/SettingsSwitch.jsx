const SettingsSwitch = (props) => (
  <span className="settings__toggle">
    <input type="checkbox" role="switch" {...props} />
    <span className="settings__toggle-slider" />
  </span>
);

export default SettingsSwitch;
