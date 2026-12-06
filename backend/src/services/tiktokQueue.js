import crypto from 'crypto';

/**
 * Cấu trúc queue:
 * Map {
 *   taskId: {
 *     url: string,
 *     resolve: Function,
 *     reject: Function,
 *     createdAt: number,
 *     status: 'pending' | 'processing'
 *   }
 * }
 */
const queue = new Map();

// Tự động dọn dẹp các task bị kẹt quá 15 giây
setInterval(() => {
  const now = Date.now();
  for (const [id, task] of queue.entries()) {
    if (now - task.createdAt > 20000) { // 20 giây timeout
      task.reject(new Error('Extension Timeout: Trình duyệt của bạn đang tắt hoặc bị kẹt.'));
      queue.delete(id);
    }
  }
}, 5000);

export function pushTask(url) {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    queue.set(id, {
      id,
      url,
      resolve,
      reject,
      createdAt: Date.now(),
      status: 'pending'
    });
  });
}

export function getPendingTask() {
  for (const [id, task] of queue.entries()) {
    if (task.status === 'pending') {
      task.status = 'processing';
      return { id: task.id, url: task.url };
    }
  }
  return null;
}

export function resolveTask(id, result) {
  const task = queue.get(id);
  if (!task) return false;
  
  if (result && result.error) {
    task.reject(new Error(result.error));
  } else {
    task.resolve(result.affiliateUrl);
  }
  queue.delete(id);
  return true;
}

export function getQueueSize() {
  return queue.size;
}
