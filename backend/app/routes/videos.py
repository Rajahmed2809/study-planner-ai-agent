from fastapi import APIRouter, BackgroundTasks, HTTPException

from ..schemas import VideoJob, VideoProcessRequest
from ..services import video_pipeline

router = APIRouter(prefix="/api/videos", tags=["videos"])


@router.post("/process", response_model=VideoJob)
async def process_video(payload: VideoProcessRequest, bg: BackgroundTasks) -> VideoJob:
    job_id = video_pipeline.new_job_id()
    await video_pipeline._set_job(
        job_id,
        {"job_id": job_id, "status": "queued", "progress": 0.0, "url": payload.url},
    )
    bg.add_task(video_pipeline.process_video, job_id, payload.user_id, payload.url, payload.title)
    return VideoJob(job_id=job_id, status="queued", progress=0.0)


@router.get("/status/{job_id}", response_model=VideoJob)
async def get_status(job_id: str) -> VideoJob:
    job = await video_pipeline.get_job(job_id)
    if not job:
        raise HTTPException(404, "job not found (may have expired)")
    return VideoJob(
        job_id=job["job_id"],
        status=job["status"],
        progress=job.get("progress", 0.0),
        note_id=job.get("note_id"),
        error=job.get("error"),
    )
