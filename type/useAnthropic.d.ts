

export namespace  UseAnthropic{
    enum EPermissionMode {
        acceptEdits="acceptEdits",
        default="default",
        bypassPermissions="bypassPermissions",
        dontAsk="dontAsk",
        plan="plan"
    }
    enum ETools {
        Read="Read",
        Edit="Edit",
        Write="Write",
        Glob="Glob",
        Grep="Grep",
        Bash="Bash",
        WebSearch="WebSearch",
        WebFetch="WebFetch",
        ToolSearch="ToolSearch",
        Agent="Agent",
        Skill="Skill",
        AskUserQuestion="AskUserQuestion",
        TaskCreate="TaskCreate",
        TaskUpdate="TaskUpdate"
    }
    interface IUseAnthropicConfig{
        prompt:string,
        permissionMode?:EPermissionMode,
        tools?:ETools
    }
}