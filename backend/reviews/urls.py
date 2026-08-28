from django.urls import path
from .views import health, study_detail, study_image, study_list

urlpatterns = [
    path('health/', health),
    path('studies/', study_list),
    path('studies/<int:study_id>/', study_detail),
    path('studies/<int:study_id>/image/', study_image),
]
