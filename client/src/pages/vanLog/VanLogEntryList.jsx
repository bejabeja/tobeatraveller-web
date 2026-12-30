import { formatAmount } from "@tobeatraveller/shared";
import ToolGroup from "../../components/toolPage/ToolGroup";
import VanLogEntryRow from "./VanLogEntryRow";

const VanLogEntryList = ({ groups, onEdit, categoryLabel, language }) => (
  <div className="van-log__list" data-private>
    {groups.map((group) => (
      <ToolGroup
        key={group.key}
        title={group.label}
        detail={group.total != null && group.currency ? formatAmount(group.total, group.currency, language) : null}
      >
        <div className="van-log__group-rows">
          {group.entries.map((entry) => (
            <VanLogEntryRow key={entry.id} entry={entry} onEdit={onEdit} categoryLabel={categoryLabel} language={language} />
          ))}
        </div>
      </ToolGroup>
    ))}
  </div>
);

export default VanLogEntryList;
