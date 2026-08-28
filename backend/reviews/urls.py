from django.urls import path
from .views import activity_list, health, study_detail, study_image, study_list

urlpatterns = [
    path('health/', health),
    path('activity/', activity_list),
    path('studies/', study_list),
    path('studies/<int:study_id>/', study_detail),
    path('studies/<int:study_id>/image/', study_image),
]
