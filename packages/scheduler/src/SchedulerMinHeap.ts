export type Heap<T extends Node> = Array<T>

export type Node = {
    id: number //任务的唯一标识
    sortIndex: number //排序的依据
}
// 获取堆顶元素
export function peek<T extends Node>(heap: Heap<T>): T | null {
    return heap.length === 0 ? null : heap[0]
}
// 向最小堆里面添加元素
export function push<T extends Node>(heap: Heap<T>, node: T): void {
    const index = heap.length
    // 先放入堆底
    heap.push(node)
    // 进行向上调整
    siftUp(heap, node, index)

}
export function pop<T extends Node>(heap: Heap<T>): T | null {
    if (heap.length === 0) {
        return null
    }
    const first = heap[0]
    const last = heap.pop()!
    if (first !== last) {
        // 证明heap中有多个元素
        heap[0] = last
        siftDown(heap, last, 0)
    }
    return first

}

function compare(a: Node, b: Node) {
    const diff = a.sortIndex - b.sortIndex
    return diff !== 0 ? diff : a.id - b.id
}
function siftUp<T extends Node>(heap: Heap<T>, node: T, i: number): void {
    let index = i
    while (index > 0) {
        //获取父节点的索引
        const parentIndex = (index - 1) >> 1
        const parent = heap[parentIndex]
        if (compare(parent, node) > 0) {
            heap[parentIndex] = node
            heap[index] = parent
            index = parentIndex
        }
        else {
            break
        }

    }
}
function siftDown<T extends Node>(heap: Heap<T>, node: T, i: number): void {
    let index = i
    const length = heap.length
    const halfLength = length >> 1
    while (index < halfLength) {
        const leftIndex = index << 1 + 1
        const left = heap[leftIndex]
        const rightIndex = leftIndex + 1
        const right = heap[rightIndex]//不一定存在
        if (compare(left, node) < 0) { //左边更小
            if (right && compare(right, node) < 0) {//右边更小
                heap[index] = right
                heap[rightIndex] = node
                index = rightIndex
            }
            else {
                heap[index] = left;
                heap[leftIndex] = node
                index = leftIndex
            }

        }
        else if (right && compare(right, node) < 0) {//右边更小
            heap[index] = right
            heap[rightIndex] = node
            index = rightIndex
        }
        else {
            return
        }
    }
}