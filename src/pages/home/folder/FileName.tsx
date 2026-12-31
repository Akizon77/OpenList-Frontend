import { Show } from "solid-js"
import type { Obj } from "~/types"

export const FileName = (props: { obj: Obj; color: string }) => (
  <>
    <Show when={props.obj.is_resume_current}>
      <strong style={{ color: props.color, "font-size": "1.15em" }}>* </strong>
    </Show>
    {props.obj.name}
  </>
)
