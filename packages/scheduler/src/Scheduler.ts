import { getCurrentTime, isFn } from "../../shared/utils";
import { peek, pop, push } from "./SchedulerMinHeap";
import {
    PriorityLevel,
    NoPriority,
    ImmediatePriority,
    UserBlockingPriority,
    NormalPriority,
    LowPriority,
    IdlePriority,
} from "./SchedulerPriorities";
import { userBlockingPriorityTimeout, lowPriorityTimeout, normalPriorityTimeout, maxSigned31BitInt } from "./ScheduleFeatureFlags";

type Callback = (args: boolean) => Callback | null | undefined

export type Task = {
    id: number;
    callback: Callback | null;
    priorityLevel: PriorityLevel;
    startTime: number;
    expirationTime: number;
    sortIndex: number;
};
const taskQueue: Array<Task> = [];
let currentTask: Task | null = null;
let currentPriorityLevel: PriorityLevel = NoPriority;

let startTime = -1;
let frameInterval = 5;
let isPerformingWork = false;

// 异步线程是否在运行
let isMessageLoopRunning = false

// 记录唯一task
let taskIdCounter = 1;
// 主线程是否在调度
let isHostCallbackScheduled = false;

function shouldYieldToHost() {
    const timeElapsed = getCurrentTime() - startTime;
    if (timeElapsed < frameInterval) {
        return false
    }
    return true
}
// 任务调度器入口函数
function schedulerCallback(priorityLevel: PriorityLevel, callback: Callback) {
    //todo:实现一个单线程任务调度
    const startTime = getCurrentTime();
    let timeout: number
    // 根据任务优先级设置超时时间
    switch (priorityLevel) {
        case ImmediatePriority:
            // 立即超时
            timeout = -1;
            break;
        case UserBlockingPriority:
            // 最终超时
            timeout = userBlockingPriorityTimeout;
            break;
        case IdlePriority:
            // 永不超时
            timeout = maxSigned31BitInt;
            break;
        case LowPriority:
            // 最终超时
            timeout = lowPriorityTimeout;
            break;
        case NormalPriority:
        default:
            // 最终超时
            timeout = normalPriorityTimeout;
            break;
    }

    // 过期时间,理论上的任务执行时间
    const expirationTime = startTime + timeout
    const newTask: Task = {
        id: taskIdCounter++,
        priorityLevel,
        callback,
        startTime,
        expirationTime,
        sortIndex: -1
    }
    // 根据超时时间来进行排序
    newTask.sortIndex = expirationTime
    push(taskQueue, newTask)

    // 调度任务task
    if (!isPerformingWork && !isHostCallbackScheduled) {
        isHostCallbackScheduled = true
        requestHostCallback();
    }
}
function requestHostCallback() {
    //todo:实现请求主线程回调
    if (!isMessageLoopRunning) {
        isMessageLoopRunning = true
        schedulePerformWorkUntilDeadline()
    }
}
const performWorkUntilDeadline = () => {
    if (isMessageLoopRunning) {
        const currentTime = getCurrentTime();
        startTime = currentTime;
        let hasMoreWork = true;
        try {
            hasMoreWork = flushWork(currentTime);
        } finally {
            if (hasMoreWork) {
                schedulePerformWorkUntilDeadline();
            } else {
                isMessageLoopRunning = false;
            }
        }
    }
};
const channel = new MessageChannel();
const port = channel.port2;
channel.port1.onmessage = performWorkUntilDeadline;
function flushWork(initialTime: number) {
    isHostCallbackScheduled = false;
    isPerformingWork = true;
    const previousPriorityLevel = currentPriorityLevel;
    try {
        return workLoop(initialTime);
    } finally {
        currentTask = null;
        currentPriorityLevel = previousPriorityLevel;
        isPerformingWork = false;
    }
}

function schedulePerformWorkUntilDeadline() {
    port.postMessage(null);
}

// 取消调度任务,由于最小堆无法直接删除,所以将任务的回调函数设置为null
// 调度过程中,当任务位于堆顶后.将其删除
function cancelCallback() {
    //todo:实现取消任务调度
    currentTask!.callback = null;
}
// 获取当前执行任务优先级
function getCurrentEventPriority(): PriorityLevel {
    return currentPriorityLevel
}

// 有很多task,每个task都有一个callback
// 一个work就是时间切片中执行的一些task
// 时间切片需要循环,就是work循环loop
// 返回true表示还没有执行完 
function workLoop(initialTime: number): boolean {
    let currentTime = initialTime
    currentTask = peek(taskQueue)
    while (currentTask !== null) {
        if (currentTask.expirationTime > currentTime && shouldYieldToHost()) {
            break
        }
        // 执行任务
        const callback = currentTask!.callback
        if (typeof callback === 'function') {
            currentTask.callback = null;
            currentPriorityLevel = currentTask.priorityLevel;
            const didUserCallbackTimeout = currentTask.expirationTime <= currentTime
            const continueCallback = callback(didUserCallbackTimeout)
            if (typeof continueCallback === 'function') {
                currentTask.callback = continueCallback;
                return true
            }
            else {
                if (currentTask === peek(taskQueue)) {
                    pop(taskQueue)
                }
            }
        }
        else {
            pop(taskQueue)
        }
        currentTask = peek(taskQueue)
    }
    if (currentTask !== null) {
        return true
    }
    else {
        return false
    }
}
// 把控制权还给主线程
export {
    NoPriority,
    ImmediatePriority,
    UserBlockingPriority,
    NormalPriority,
    LowPriority,
    IdlePriority,
    schedulerCallback,
    cancelCallback,
    shouldYieldToHost as shouldYield,
}
